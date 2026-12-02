// 앱 화면을 기기에 저장해 두고, 인터넷이 안 될 때도 열리게 해요. 메모 데이터는 여기서 다루지 않아요.
const CACHE = 'simple-notes-v3';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const NETWORK_WAIT = 3000; // 인터넷이 느리면 3초 뒤 저장해 둔 화면을 먼저 보여 줘요.

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 항상 서버에 "바뀐 게 있는지" 먼저 물어봐서(cache: no-cache) 새 버전을 바로 보여 줘요.
// 인터넷이 안 되면 저장해 둔 화면을 보여 줘요.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromCache = () => cache.match(req, { ignoreSearch: true })
      .then((r) => r || (req.mode === 'navigate' ? cache.match('./index.html') : null));
    const network = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    e.waitUntil(network.catch(() => {}));
    const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT));
    try {
      const first = await Promise.race([network, timeout]);
      if (first) return first;
      return (await fromCache()) || (await network);
    } catch (err) {
      return (await fromCache()) || Response.error();
    }
  })());
});
