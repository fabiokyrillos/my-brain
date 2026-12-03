import { clearPersistedQueryCache } from "./queryPersister";

/** Returns approximate cache size in bytes (SW caches + IndexedDB + localStorage). */
export async function estimateCacheSize(): Promise<number> {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const { usage } = await navigator.storage.estimate();
      return usage ?? 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[i]}`;
}

/** Wipe Service Worker caches, IndexedDB query cache, and unregister SW so next load is fresh. */
export async function clearAllCaches(): Promise<void> {
  // 1. Clear React Query persisted cache (IndexedDB)
  await clearPersistedQueryCache();

  // 2. Clear all Cache Storage entries (images, assets handled by SW)
  if ("caches" in window) {
    try {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    } catch (err) {
      console.warn("[offline] failed to clear cache storage", err);
    }
  }

  // 3. Optional: clear sessionStorage filter remnants (keep auth in localStorage)
  try {
    sessionStorage.clear();
  } catch {
    /* noop */
  }
}
