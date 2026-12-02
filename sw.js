/* Notifications de l'iPhone : affiche le rappel, et ouvre le bon post quand on le touche. Ne garde rien d'autre. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch { m = {}; }
  e.waitUntil(self.registration.showNotification(m.titre || 'Vitrine', { body: m.texte || '', tag: m.etiquette || 'vitrine', data: { url: m.url || '' }, icon: 'icone-192.png' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const base = self.registration.scope, u = String(e.notification.data?.url || ''), url = u.startsWith(base) ? u : `${base}tel.html`;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { const c = l.find((x) => x.url.startsWith(`${base}tel.html`)); if (!c) return self.clients.openWindow(url); c.postMessage({ ouvrir: url }); return c.focus(); }));
});
