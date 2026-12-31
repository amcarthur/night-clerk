import type { Theme } from "./content";
const store = "themes";
function access<T>(fn: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("clerk-library", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(store);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(store, "readwrite");
      const query = fn(tx.objectStore(store));
      tx.oncomplete = () => {
        db.close();
        resolve(query.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
export const saveTheme = (theme: Theme) =>
  access((s) => s.put(theme, theme.name));
export const getTheme = (key: string) => access((s) => s.get(key));
export const listThemes = () =>
  access((s) => s.getAllKeys()).then((keys) => keys.map(String));
export const deleteTheme = (key: string) => access((s) => s.delete(key));
