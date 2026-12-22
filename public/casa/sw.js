// The old Casa app installed a service worker at /casa/, which answers from the phone's cache: such a phone would keep
// opening the old app and never reach the redirect to /lar. A browser takes no redirect for the worker's own file, so
// this one is served as it is (src/proxy.ts). It removes the worker and its caches, and opens the house's page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
      for (const page of await self.clients.matchAll({ type: "window" })) await page.navigate("/lar");
    })(),
  );
});
