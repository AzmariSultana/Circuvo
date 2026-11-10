const CACHE_NAME = "circuvo-static-v2";
const OFFLINE_URL = "/offline";
const IS_LOCALHOST =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1" ||
  self.location.hostname === "[::1]";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-maskable-512.png",
  "/images/circuvo.png",
];

function sanitizeDestinationUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "/";
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  return trimmed;
}

function buildFallbackOfflineHtml() {
  return (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\" />" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\" />" +
    "<title>Offline - Circuvo</title>" +
    "<style>body{font-family:system-ui,-apple-system,sans-serif;background:#F3F8F6;color:#0F172A;margin:0;padding:24px;display:flex;min-height:100vh;align-items:center;justify-content:center}main{max-width:420px;background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:24px;text-align:center}a,button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border-radius:12px;font-weight:600;font-size:16px;text-decoration:none;margin:8px 4px;cursor:pointer}button{background:#00734D;color:#fff;border:none}a{background:#fff;color:#0F172A;border:1px solid #CBD5E1}</style>" +
    "</head><body><main><h1>Circuvo</h1>" +
    "<p>You appear to be offline. Reconnect to load live pickup updates.</p>" +
    "<p><button onclick=\"window.location.reload()\">Try again</button>" +
    "<a href=\"tel:01234567891\">Call 01234567891</a></p>" +
    "</main></body></html>"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("circuvo-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API responses, auth routes, socket handshakes, or dev HMR.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/socket.io") ||
    url.pathname.startsWith("/_next/webpack-hmr")
  ) {
    return;
  }

  // Navigations: always go network-first, falling back to /offline when disconnected.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match(OFFLINE_URL);
        if (cachedOffline) return cachedOffline;
        return new Response(buildFallbackOfflineHtml(), {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }),
    );
    return;
  }

  // Immutable hashed Next build chunks (production hosts only) and PWA icons/images: cache-first.
  // Never cache /_next/static/ on localhost so next dev / local rebuilds never serve stale chunks.
  const isStaticAsset =
    (!IS_LOCALHOST && url.pathname.startsWith("/_next/static/")) ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/");

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Circuvo",
    body: "You have a new update.",
    url: "/",
    tag: "circuvo-notification",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Circuvo",
          body: typeof parsed.body === "string" ? parsed.body : payload.body,
          url: sanitizeDestinationUrl(parsed.url),
          tag: typeof parsed.tag === "string" && parsed.tag ? parsed.tag : payload.tag,
          icon: typeof parsed.icon === "string" ? parsed.icon : payload.icon,
          badge: typeof parsed.badge === "string" ? parsed.badge : payload.badge,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch {
        // Keep defaults.
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: true,
      data: { url: payload.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = sanitizeDestinationUrl(event.notification?.data?.url);
  const destinationUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          if (client.url === destinationUrl) {
            return client.focus();
          }
          if ("navigate" in client) {
            return client.navigate(destinationUrl).then((navigated) => (navigated ? navigated.focus() : client.focus()));
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(destinationUrl);
      }
      return undefined;
    }),
  );
});
