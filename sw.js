/* Recorrido 3D · © 2026 Fernando Dapica · Todos los derechos reservados. */
/* Recorrido 3D – service worker: funciona sin conexión.
   Cuando cambies index.html, sube también este archivo cambiando la versión. */
const CACHE = 'recorrido3d-v2.9.68';
const ASSETS = ['./', './index.html', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-192.png', './icons/maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'r3d-conf').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.includes('/videos/')) return; // los vídeos de «Cómo instalar» se ven en directo, no se guardan
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => undefined);
    return cached || (await net) || new Response('Sin conexión', { status: 503 });
  }));
});

/* A dónde lleva cada aviso. El buzón manda '#att' tanto en los recordatorios (🏹) como en «¿Vienes?»: los recordatorios van al calendario */
const sitio = n => n.u === '#att' && /^🏹/.test(n.t) ? '#cal' : !n.u && /^🧪/.test(n.t) ? '#av' : n.u || '';

/* Avisos en el móvil: el buzón da un toque y aquí se recoge qué hay que enseñar */
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let L = [];
    try {
      const r = await (await caches.open('r3d-conf')).match('./__conf');
      const cf = r && await r.json();
      if (cf && cf.u) {
        const res = await fetch(cf.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: cf.k, a: 'avisosLeer', dev: cf.dev }), redirect: 'follow' });
        const o = await res.json();
        if (o && o.ok) L = o.avisos || [];
      }
    } catch (_) {}
    if (!L.length) L = [{ id: 'r3d', t: 'Recorrido 3D', b: 'Tienes un aviso nuevo. Toca para verlo.', u: '' }];
    // los que llevan más de un día en el panel se quitan al llegar otro
    try { (await self.registration.getNotifications()).forEach(n => { if (Date.now() - n.timestamp > 864e5) n.close(); }); } catch (_) {}
    await Promise.all(L.map(n => self.registration.showNotification(n.t, { body: n.b, tag: n.id, icon: './icons/icon-192.png', data: { u: sitio(n) } })));
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.u) || '';
  e.waitUntil((async () => {
    const L = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = L.find(x => x.visibilityState === 'visible') || L[0];
    if (c) try { await c.focus(); c.postMessage({ av: u }); return; } catch (_) {}
    await clients.openWindow(new URL('./' + u, self.registration.scope).href);
  })());
});
