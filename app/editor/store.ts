import type { Project } from "../../lib/editor.ts";
import type { Word } from "../../lib/revoice.ts";
import type { Media } from "./media.ts";

/** The project being worked on, kept in this browser only so closing the page loses nothing. */
export type Kept = { project: Project; heard: Record<string, Word[]>; spoken: Record<string, string>; names?: string; media: { id: string; name: string }[] };
let ready: Promise<IDBDatabase> | undefined;
const open = () => ready ??= new Promise((done, fail) => {
  const request = indexedDB.open("prabhav-editor", 1);
  request.onupgradeneeded = () => { request.result.createObjectStore("files"); request.result.createObjectStore("work"); };
  request.onsuccess = () => done(request.result);
  request.onerror = () => { ready = undefined; fail(request.error); };
});
async function run<T>(name: "files" | "work", mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await open();
  return new Promise((done, fail) => {
    const action = base.transaction(name, mode), request = work(action.objectStore(name));
    action.oncomplete = () => done(request.result);
    action.onabort = action.onerror = () => fail(action.error);
  });
}
export const saveWork = (kept: Kept) => run("work", "readwrite", (s) => s.put(kept, "now"));
export const readWork = () => run<Kept | undefined>("work", "readonly", (s) => s.get("now"));
export const saveFile = (m: Pick<Media, "id" | "file">) => run("files", "readwrite", (s) => s.put(m.file, m.id));
export const readFile = (id: string) => run<Blob | undefined>("files", "readonly", (s) => s.get(id));
export const dropFile = (id: string) => run("files", "readwrite", (s) => s.delete(id));
export async function clearWork() { await run("work", "readwrite", (s) => s.clear()); await run("files", "readwrite", (s) => s.clear()); }
