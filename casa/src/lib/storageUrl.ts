import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Buckets whose objects are readable without a session. Everything else in
 * this project's storage is private, so an address saved as a "public" URL, or
 * as a signed URL that has since expired, does not load on its own.
 */
const PUBLIC_BUCKETS = new Set(["avatars"]);

/** The bucket and object path inside one of this project's storage addresses. */
export function parseStorageUrl(url: string | null | undefined): { bucket: string; path: string } | null {
  if (!url) return null;
  const match = url.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/);
  if (!match) return null;
  return { bucket: match[1], path: decodeURIComponent(match[2]) };
}

const ONE_HOUR = 60 * 60;

/**
 * A loadable address for a stored image.
 *
 * An address in a private bucket is exchanged for a fresh signed one; an
 * external address, or one in a public bucket, is returned as it is. While the
 * exchange is pending the result is `null`, so nothing requests the address
 * that is known not to load.
 */
export function useSignedStorageUrl(url: string | null | undefined): string | null {
  const target = parseStorageUrl(url);
  const needsSigning = !!target && !PUBLIC_BUCKETS.has(target.bucket);

  const { data } = useQuery({
    queryKey: ["signed-storage-url", target?.bucket, target?.path],
    enabled: needsSigning,
    // Signed for an hour, refreshed a little before that.
    staleTime: (ONE_HOUR - 10 * 60) * 1000,
    gcTime: ONE_HOUR * 1000,
    queryFn: async () => {
      const { data: signed, error } = await supabase.storage
        .from(target!.bucket)
        .createSignedUrl(target!.path, ONE_HOUR);
      if (error || !signed) return null;
      return signed.signedUrl;
    },
  });

  if (!url) return null;
  return needsSigning ? data ?? null : url;
}
