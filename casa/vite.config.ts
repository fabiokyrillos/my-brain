import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";
import { mkdirSync, rmSync, writeFileSync } from "fs";

// Build-time version metadata. Re-evaluated on every `vite build`, giving
// each deploy a unique version string the user can verify in-app.
const APP_BUILD_DATE = new Date().toISOString();
const APP_VERSION = APP_BUILD_DATE.replace(/[-:T]/g, "").slice(0, 12); // e.g. 202604251432

// https://vitejs.dev/config/
// The app is served under /casa/ on every origin: on its own Netlify domain and,
// through a rewrite, under My Brain's domain. The build lands in dist/casa so the
// files sit at that path on Netlify (publish directory: dist).
const BASE = "/casa/";

// Before the move the service worker was registered at the root scope, with the
// old index.html in its cache. A browser that still has it would keep serving
// that copy forever: its update check asks for /sw.js, and a redirect is not an
// acceptable answer to that request. So the root keeps a real /sw.js whose only
// job is to remove its own registration and caches and reload the page, which
// then lands on /casa/ and registers the current worker there.
const RETIRED_ROOT_WORKER = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: "window" });
    for (const client of windows) client.navigate(client.url);
  })());
});
`;

function retireRootWorker() {
  return {
    name: "retire-root-worker",
    apply: "build" as const,
    // Start from an empty dist. Vite only empties dist/casa, and Netlify keeps
    // the checkout between builds: without this, the files of the build from
    // before the move stay at the root and are published again.
    buildStart() {
      rmSync(path.resolve(__dirname, "dist"), { recursive: true, force: true });
    },
    closeBundle() {
      const root = path.resolve(__dirname, "dist");
      mkdirSync(root, { recursive: true });
      writeFileSync(path.join(root, "sw.js"), RETIRED_ROOT_WORKER);
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: BASE,
  server: {
    host: "::",
    port: 8080,
  },
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __APP_BUILD_DATE__: JSON.stringify(APP_BUILD_DATE),
  },
  plugins: [
    react(),
    retireRootWorker(),
    VitePWA({
      registerType: "prompt",
      injectRegister: null,
      devOptions: { enabled: false },
      includeAssets: ["favicon.ico"],
      manifest: {
        name: "Casa Amor Fluxo",
        short_name: "CasaFluxo",
        description: "Controle financeiro e organização da casa",
        theme_color: "#1a1a1a",
        background_color: "#ffffff",
        display: "standalone",
        start_url: BASE,
        scope: BASE,
        icons: [
          {
            src: `${BASE}pwa-192x192.png`,
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: `${BASE}pwa-512x512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
        navigateFallback: `${BASE}index.html`,
        navigateFallbackDenylist: [/^\/~oauth/, /^\/api/, /\.\w+$/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        runtimeCaching: [
          // 1. Supabase Storage images (travel photos, avatars, tip banners)
          //    Stale-While-Revalidate: instant offline + silent refresh.
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith(".supabase.co") &&
              url.pathname.includes("/storage/v1/object/"),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "supabase-storage-images",
              cacheableResponse: { statuses: [0, 200] },
              // Signed URLs carry a token that changes on every fetch; key the
              // cache by file path only so offline lookups still hit.
              plugins: [
                {
                  cacheKeyWillBeUsed: async ({ request }) => {
                    const u = new URL(request.url);
                    u.search = "";
                    u.pathname = u.pathname.replace("/object/sign/", "/object/public/");
                    return u.href;
                  },
                },
              ],
              // No expiration — only manual "Clear cache" wipes it.
            },
          },
          // 2. Any other image request (CDNs, og images, etc.)
          {
            urlPattern: ({ request }) => request.destination === "image",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "images",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 3. Google Fonts stylesheets
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "google-fonts-stylesheets",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 4. Google Fonts files
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-webfonts",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 5. Supabase REST/Auth API — Network-First so writes/reads stay fresh,
          //    but offline reads still work from cache.
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith(".supabase.co") &&
              (url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/")),
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-api",
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist/casa",
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          ui: ["@radix-ui/react-dialog", "@radix-ui/react-popover", "@radix-ui/react-select"],
          maps: ["react-simple-maps"],
        },
      },
    },
  },
}));
