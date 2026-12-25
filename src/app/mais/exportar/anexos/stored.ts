import "server-only";
import type { Stored } from "@/lib/export-files";
import { supabaseEnv } from "@/lib/supabase/env";

const failure = (code: unknown) => Object.assign(new Error("a file could not be read"), { code });

/**
 * Reads files from Storage as the member of that token: the bytes of one, whole, or null when Storage has no such file, or none
 * that this member may read. Not through the client of the app, which would renew the session with no way to tell the browser.
 */
export function storedAs(token: string, signal: AbortSignal) {
  const { url, key } = supabaseEnv();
  // As stored: no copy packed on the way, whose size would not be that of the file.
  const headers = { apikey: key, authorization: `Bearer ${token}`, "accept-encoding": "identity" };
  const ask = (what: string, { bucket, path }: Stored) =>
    fetch(`${url}/storage/v1/object/${what}/${[bucket, ...path.split("/")].map(encodeURIComponent).join("/")}`, { headers, cache: "no-store", signal });

  return async (file: Stored): Promise<Uint8Array | null> => {
    // A step up or an empty one is no name of a file, and in an address would lead elsewhere.
    if (file.path.split("/").some((step) => step === "" || step === "." || step === "..")) return null;
    const response = await ask("authenticated", file);
    if (!response.ok) {
      const said = (await response.json().catch(() => null)) as { statusCode?: string; error?: string } | null;
      // Storage answers 400 and says 404 inside; a name that it cannot hold, it does not have.
      if (response.status === 404 || said?.statusCode === "404" || said?.error === "InvalidKey") return null;
      throw failure(said?.statusCode ?? response.status);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    // What was cut on the way may look whole: the size is that which Storage says.
    if (bytes.length !== (sizeIn(response.headers) ?? (await sizeOf(file)))) throw failure("cut_short");
    return bytes;
  };

  async function sizeOf(file: Stored) {
    const response = await ask("info/authenticated", file);
    const size = response.ok ? ((await response.json()) as { size?: unknown }).size : null;
    return typeof size === "number" ? size : null;
  }
}

function sizeIn(headers: Headers) {
  const size = headers.get("content-length");
  return size === null ? null : Number(size);
}
