// 앱 화면 파일을 폰에 저장해 두고(인터넷이 없어도 열리게), 새 버전이 있으면 받아옵니다.
// 명단 데이터는 여기서 다루지 않아요 (Firebase가 따로 관리).
const CACHE = "gyeongjosa-v2";
const SHELL = ["./", "index.html", "style.css", "shell.css", "shell.js", "app.js", "firebase-config.js",
  "manifest.webmanifest", "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js",
  "vendor/firebase-firestore-compat.js", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
