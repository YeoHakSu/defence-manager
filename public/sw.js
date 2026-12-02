// Network-first: never serve an old game build after an update.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => new Response('인터넷에 연결한 후 다시 실행해 주세요.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));
});
