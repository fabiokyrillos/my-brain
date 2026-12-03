import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";

// Build-time version metadata. Re-evaluated on every `vite build`, giving
// each deploy a unique version string the user can verify in-app.
const APP_BUILD_DATE = new Date().toISOString();
const APP_VERSION = APP_BUILD_DATE.replace(/[-:T]/g, "").slice(0, 12); // e.g. 202604251432

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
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
        start_url: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
        navigateFallback: "/index.html",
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
