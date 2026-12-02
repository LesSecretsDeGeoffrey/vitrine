/* Coffre : les fichiers déposés restent sur le Mac (IndexedDB) jusqu'à leur envoi, même si l'onglet se ferme. */
let base = null;
function ouvrir() {
  base ||= new Promise((ok, ko) => { const r = indexedDB.open('vitrine', 1); r.onupgradeneeded = () => r.result.createObjectStore('fichiers'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  return base;
}
async function avec(mode, f) { const d = await ouvrir(); return new Promise((ok, ko) => { const t = d.transaction('fichiers', mode), r = f(t.objectStore('fichiers')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ko(t.error); }); }
export const coffre = { poser: (id, f) => avec('readwrite', (s) => s.put(f, id)), lire: (id) => avec('readonly', (s) => s.get(id)), effacer: (id) => avec('readwrite', (s) => s.delete(id)), cles: () => avec('readonly', (s) => s.getAllKeys()) };
