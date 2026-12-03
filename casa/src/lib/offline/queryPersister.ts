import { get, set, del, keys } from "idb-keyval";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

/**
 * IndexedDB-backed persister for the React Query cache.
 * Stores the entire dehydrated cache under a single key so it survives reloads
 * and powers offline navigation.
 */
const CACHE_KEY = "react-query-cache-v1";

export function createIDBPersister(): Persister {
  return {
    persistClient: async (client: PersistedClient) => {
      try {
        await set(CACHE_KEY, client);
      } catch (err) {
        // Quota exceeded or serialization issues — fail silently, runtime cache still works.
        console.warn("[offline] failed to persist query cache", err);
      }
    },
    restoreClient: async () => {
      try {
        return (await get<PersistedClient>(CACHE_KEY)) ?? undefined;
      } catch {
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        await del(CACHE_KEY);
      } catch {
        /* noop */
      }
    },
  };
}

/** Wipe ALL cached app data (queries + any other idb-keyval entries). */
export async function clearPersistedQueryCache() {
  try {
    const allKeys = await keys();
    await Promise.all(allKeys.map((k) => del(k)));
  } catch (err) {
    console.warn("[offline] failed to clear idb cache", err);
  }
}
