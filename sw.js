/* もくもくパズル Service Worker
   ページ本体＝ネット優先＋サーバーに最新確認を強制（HTTPの10分キャッシュを信じない）
   その他アセット＝キャッシュ優先 */
const CACHE = "mokumoku-v19";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const isPage = e.request.mode === "navigate" || e.request.destination === "document";
  if (isPage) {
    // ネット優先＋no-cache＝必ずサーバーへ最新確認（変更なしなら軽い応答で済む）
    e.respondWith(
      fetch(e.request, { cache: "no-cache" }).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => { c.put("./index.html", copy); });
        return res;
      }).catch(() =>
        caches.match("./index.html", { ignoreSearch: true })
      )
    );
    return;
  }
  // アセットはキャッシュ優先（なければ取得してキャッシュ）
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit =>
      hit ||
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => { c.put(e.request, copy); });
        return res;
      })
    )
  );
});
