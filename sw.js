const prefix = "violaapex-" + self.registration.scope;
const cacheName = prefix + "0.3.1-1";
const core = ["./","./index.html","./client.html","./coach.css","./storage.js","./studio.js","./classes.js","./reviews.js","./coach.js","./portal.js","./app.js","./manifest.webmanifest","./icon.svg",
  "./apple-touch-icon.png","./icon-192.png","./icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(core.map(path => new Request(path, {cache:"reload"})))));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(request, {ignoreSearch:true});
    if (hit) return hit;
    try { return await fetch(request); }
    catch {
      if (request.mode === "navigate") return cache.match("./index.html");
      return new Response("Offline", {status:503});
    }
  })());
});
