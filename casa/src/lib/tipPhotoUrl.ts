import { supabase } from "@/integrations/supabase/client";

/**
 * Extracts the storage object path (without bucket prefix) from a Supabase
 * public/signed storage URL for the `tip-photos` bucket.
 * Returns null if the URL doesn't match.
 */
export function extractTipPhotoPath(url: string): string | null {
  if (!url) return null;
  const m = url.match(/\/storage\/v1\/object\/(?:public|sign)\/tip-photos\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Given an array of items with a `url` field pointing to the tip-photos bucket,
 * replaces each `url` with a fresh signed URL. Items whose URLs are external
 * (not in tip-photos) are left untouched.
 */
export async function signTipPhotoUrls<T extends { url: string | null }>(
  items: T[],
  expiresInSeconds = 60 * 60,
): Promise<T[]> {
  if (!items || items.length === 0) return items;

  const pathByIndex = items.map((item) => (item.url ? extractTipPhotoPath(item.url) : null));
  const paths = pathByIndex.filter((p): p is string => !!p);
  if (paths.length === 0) return items;

  const { data, error } = await supabase.storage
    .from("tip-photos")
    .createSignedUrls(paths, expiresInSeconds);

  if (error || !data) return items;

  const signedByPath = new Map<string, string>();
  data.forEach((entry) => {
    if (entry.path && entry.signedUrl) signedByPath.set(entry.path, entry.signedUrl);
  });

  return items.map((item, idx) => {
    const path = pathByIndex[idx];
    if (!path) return item;
    const signed = signedByPath.get(path);
    return signed ? { ...item, url: signed } : item;
  });
}
