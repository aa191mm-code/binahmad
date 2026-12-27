/* يفتح التطبيق بسرعة ومع ضعف الإنترنت، ويستقبل الإشعارات.
   يحفظ ملفات الموقع فقط: لا يحفظ بيانات العائلة ولا صورها. */
const CACHE = 'binahmad-1798339597';
const keep = async (q, r) => { if (r.ok && r.type === 'basic') { const c = await caches.open(CACHE); await c.put(q, r.clone()); } return r; };
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), r = await fetch('./', { cache: 'no-cache' });
    if (!r.ok) throw new Error('page');
    const html = await r.clone().text(); await c.put('./', r);
    await Promise.allSettled([...html.matchAll(/(?:src|href)="((?:js|css|img)\/[^"]+)"/g)].map(m => c.add(m[1])));
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('binahmad-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.pathname.endsWith('/sw.js')) return;
  if (q.mode === 'navigate') {
    // الصفحة من الشبكة أولاً، ومن المحفوظ إذا تأخرت
    const net = fetch(q).then(r => keep('./', r)); e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const slow = new Promise(ok => setTimeout(ok, 3500));
      const r = await Promise.race([net.catch(() => null), slow]);
      return r || (await caches.match('./', { cacheName: CACHE })) || net;
    })());
  } else if (u.searchParams.has('v') || /\/(fonts|img)\//.test(u.pathname)) e.respondWith(caches.match(q, { cacheName: CACHE }).then(r => r || fetch(q).then(x => keep(q, x))));
  else e.respondWith(fetch(q).then(r => keep(q, r)).catch(async x => { const r = await caches.match(q, { cacheName: CACHE }); if (r) return r; throw x; }));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* إشعار بلا محتوى */ }
  e.waitUntil(self.registration.showNotification(d.title || 'عائلة البن أحمد', { body: d.body || 'يوجد جديد في موقع العائلة', icon: 'img/icon-192.png', tag: d.tag || 'family', renotify: true, lang: 'ar', dir: 'rtl', data: { url: /^#[a-z]+$/.test(d.url || '') ? d.url : '#home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '#home', self.registration.scope).href;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => c.url.startsWith(self.registration.scope));
    if (!w) return self.clients.openWindow(url);
    w.postMessage({ go: new URL(url).hash }); return w.focus();
  })());
});
