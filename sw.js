// 画家たちの生きた時代：ネットなしでも開けるようにする仕組み（build_pwa.py が作成）
// 中身は原稿の版（2026.12.13-2版）ごとに入れ替わる。版を上げて作り直すと、古い保存分は消える。
// 同じ github.io の他のアプリと保存場所を共有するため、名前の頭に PREFIX を付け、自分の分だけを消す。
const PREFIX = 'painters-timeline-';
const VERSION = PREFIX + "2026.12.13-2版";
const FILES = ['./manifest.json', './icon-192.png', './icon-512.png'];

// index.html は画像入りで大きいので、1回だけ取って './' と './index.html' の両方の名前で保存する
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => fetch(new Request('./index.html', {cache: 'reload'}))
        .then(r => {
          if (!r.ok) throw new Error('index.html を取得できません');
          return Promise.all([c.put('./', r.clone()), c.put('./index.html', r)]);
        })
        .then(() => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ネットにつながるときは最新を出して保存し直す。つながらないときは保存分を出す
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!url.href.startsWith(self.registration.scope) || url.pathname.endsWith('/sw.js')) return;
  url.search = '';  // ?utm_... などが付いても1つとして保存する
  const key = url.href;
  e.respondWith(
    fetch(req).then(r => {
      if (r.ok && r.type === 'basic') {
        const copy = r.clone();
        e.waitUntil(caches.open(VERSION).then(c => c.put(key, copy)).catch(() => {}));
      }
      return r;
    }).catch(() =>
      caches.open(VERSION).then(c =>
        c.match(key).then(r => r || (req.mode === 'navigate' ? c.match('./index.html').then(x => x || Response.error()) : Response.error()))
      )
    )
  );
});
