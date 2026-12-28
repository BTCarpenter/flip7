const prefix = "flip7-scoreboard-";
const version = prefix + "v6";
const assets = [
  "./", "./index.html", "./styles.css", "./theme.js", "./script.js", "./manifest.webmanifest",
  "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png",
  "./fonts/outfit.ttf", "./fonts/dm-mono.ttf", "./fonts/dm-mono-medium.ttf"
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: "reload" })))
  ));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  if (!assets.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return (await cache.match(url.href)) || fetch(event.request);
  })());
});
