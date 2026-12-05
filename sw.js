const scope = new URL(self.registration.scope);
const cachePrefix = `le-bloc:${scope.pathname}:`;
const cacheName = `${cachePrefix}1`;
const indexUrl = new URL("index.html", scope).href;
const assets = [
  "manifest.webmanifest",
  "icons/le-bloc-180.png",
  "icons/le-bloc-192.png",
  "icons/le-bloc-512.png"
].map((path) => new URL(path, scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([indexUrl, ...assets].map((url) => new Request(url, { cache: "reload" })));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function loadPage(request) {
  const cache = await caches.open(cacheName);
  let response;
  try {
    response = await fetch(request);
  } catch {
    return cache.match(indexUrl);
  }
  if (response.ok && !response.redirected && response.headers.get("content-type")?.includes("text/html")) {
    // Keep the last online version available when the app is reopened offline.
    await cache.put(indexUrl, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === scope.origin &&
      (url.pathname === scope.pathname || url.pathname === new URL(indexUrl).pathname)) {
    event.respondWith(loadPage(request));
  } else if (assets.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
  }
});
