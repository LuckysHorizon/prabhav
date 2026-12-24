import type { Draft, SceneInput, Take } from "../../lib/types.ts";

/** Scenes and their sounds are kept in this browser only. Nothing here is sent anywhere. */
export type Version = { take: Take; name: string; from: string };
export type Saved = {
  id: string; at: number; input: SceneInput; takes: Take[]; more: Draft[];
  /** The extra lines, once someone opened them. */
  opened?: Take[];
  /** What each take was changed into, by the first take's id. */
  versions: Record<string, Version[]>;
};
export type Stored = { blob: Blob; times: number[] };

const most = 50;
let ready: Promise<IDBDatabase> | undefined;
const open = () => ready ??= new Promise((done, fail) => {
  const request = indexedDB.open("prabhav", 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("scenes", { keyPath: "id" });
    request.result.createObjectStore("sounds");
  };
  request.onsuccess = () => done(request.result);
  request.onerror = () => { ready = undefined; fail(request.error); };
});

async function run<T>(name: "scenes" | "sounds", mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  return new Promise((done, fail) => {
    const action = database.transaction(name, mode);
    const request = work(action.objectStore(name));
    action.oncomplete = () => done(request.result);
    action.onabort = action.onerror = () => fail(action.error);
  });
}

export const list = async (): Promise<Saved[]> =>
  (await run<Saved[]>("scenes", "readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at);

export async function keep(scene: Saved) {
  await run("scenes", "readwrite", (s) => s.put(scene));
  for (const old of (await list()).slice(most)) await forget(old);
}

/** Removes a scene and every sound made for it. */
export async function forget(scene: Saved) {
  await run("scenes", "readwrite", (s) => s.delete(scene.id));
  const takes = [...scene.takes, ...scene.opened ?? [], ...Object.values(scene.versions).flat().map((v) => v.take)];
  for (const { id } of takes) {
    await run("sounds", "readwrite", (s) => s.delete(IDBKeyRange.bound(`${id}|`, `${id}|\uffff`)));
  }
}

export const readSound = (key: string) => run<Stored | undefined>("sounds", "readonly", (s) => s.get(key));
export const keepSound = (key: string, sound: Stored) => run("sounds", "readwrite", (s) => s.put(sound, key));
