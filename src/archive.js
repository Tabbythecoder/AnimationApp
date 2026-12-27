// History is local to this browser profile. Store revisions atomically, never overwrite project files.
let database;
function openDB() {
  return database ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("motion-manga-studio", 2);
    req.onupgradeneeded = () => {
      for(const name of ["history","library","vfx"])if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name,{autoIncrement:true});
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function archive(store, op, value) {
  if (window.desktop?.storage) return window.desktop.action("archive", { store, op, value });
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, op === "get" || op === "keys" ? "readonly" : "readwrite");
    const table = tx.objectStore(store);
    const req = op === "keys" ? table.getAllKeys() : table[op](value);
    if (store === "history" && op === "add") {
      const keys = table.getAllKeys();
      keys.onsuccess = () => keys.result.slice(0, -20).forEach(k => table.delete(k));
    }
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
