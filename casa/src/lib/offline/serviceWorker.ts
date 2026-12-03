import { toast } from "sonner";

/**
 * Registers the PWA service worker (production only) with safe guards
 * for Lovable iframe previews. When a new build is detected we silently
 * activate it and notify the user via a toast.
 */
export function setupServiceWorker() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  // Don't run inside Lovable preview iframes — SW interferes with hot reload.
  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const host = window.location.hostname;
  const isPreviewHost =
    host.includes("id-preview--") ||
    host.includes("lovableproject.com") ||
    host === "localhost" ||
    host === "127.0.0.1";

  if (isInIframe || isPreviewHost) {
    // Cleanup any previously-registered SW so dev/preview is never stale.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
    return;
  }

  // Production: lazy-register vite-plugin-pwa's virtual SW.
  import("virtual:pwa-register")
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          // New version detected — activate it silently and notify.
          toast.success("Conteúdo atualizado", {
            description: "Uma nova versão foi carregada em segundo plano.",
            duration: 4000,
          });
          updateSW(true);
        },
        onOfflineReady() {
          toast.success("Pronto para uso offline", {
            description: "O app agora funciona sem conexão.",
            duration: 3000,
          });
        },
      });
    })
    .catch((err) => {
      console.warn("[offline] SW registration failed", err);
    });
}
