import { listed, type Shown } from "../../lib/shelf.ts";

/** The videos Saathi may open when asked. Only their names and dates are read until one is opened. */
export type Shelf = { items: (Shown & { file: () => Promise<File> })[]; folder: string };
type Folder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemHandle>;
  queryPermission?(o: { mode: "read" }): Promise<PermissionState>; requestPermission?(o: { mode: "read" }): Promise<PermissionState>;
};
type Opener = { showDirectoryPicker?: (o: { id: string; mode: "read"; startIn: "videos" }) => Promise<Folder> };

const isVideo = (name: string) => /\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(name) && !name.startsWith(".");
/** iPhones and Firefox can't open a folder this way. There, several videos are chosen at once instead. */
export const opensFolders = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

function store<T>(mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((done, fail) => {
    const open = indexedDB.open("saathi", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kept");
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, asked = use(db.transaction("kept", mode).objectStore("kept"));
      asked.onsuccess = () => { done(asked.result); db.close(); };
      asked.onerror = () => { fail(asked.error); db.close(); };
    };
  });
}

async function read(folder: Folder): Promise<Shelf> {
  const found: { name: string; at: number; file: () => Promise<File> }[] = [];
  for await (const entry of folder.values()) {
    if (entry.kind !== "file" || !isVideo(entry.name)) continue;
    const handle = entry as FileSystemFileHandle;
    try { found.push({ name: entry.name, at: (await handle.getFile()).lastModified, file: () => handle.getFile() }); } catch { /* It was moved or can't be read. */ }
    if (found.length >= 500) break;
  }
  return { items: listed(found), folder: folder.name };
}

/** Asks for a folder, once. It must run straight from a tap. Null when nothing was chosen. */
export async function chooseFolder(): Promise<Shelf | null> {
  try {
    const folder = await (window as unknown as Opener).showDirectoryPicker!({ id: "saathi", mode: "read", startIn: "videos" });
    store("readwrite", (s) => s.put(folder, "folder")).catch(() => {});
    return await read(folder);
  } catch (error) { if ((error as Error).name === "AbortError") return null; throw error; }
}
/** The folder from last time. "ask" means that the browser wants one tap before it opens it again. */
export async function lastFolder(tapped: boolean): Promise<Shelf | "ask" | null> {
  if (!opensFolders()) return null;
  try {
    const folder = await store<Folder | undefined>("readonly", (s) => s.get("folder"));
    if (!folder) return null;
    const may = await folder.queryPermission?.({ mode: "read" });
    if (may === "granted") return await read(folder);
    if (may !== "prompt") return null;
    if (!tapped) return "ask";
    return await folder.requestPermission?.({ mode: "read" }) === "granted" ? await read(folder) : null;
  } catch { return null; }
}
export const shelfOf = (files: File[]): Shelf => ({ items: listed(files.map((f) => ({ name: f.name, at: f.lastModified, file: async () => f }))), folder: "" });
