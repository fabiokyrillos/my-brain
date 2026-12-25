import { redirect } from "next/navigation";
import { EXPORT_FAILED, fileName } from "@/lib/export";
import { exportZip } from "@/lib/export-file";
import { requireMember } from "@/lib/session";
import { supabaseEnv } from "@/lib/supabase/env";

/** As long as the host lets an answer take: a large copy on a slow connection is not cut. */
export const maxDuration = 300;

/**
 * The file of "Exportar meus dados": everything the member who asks may read, made while it is sent to their browser and
 * kept nowhere. Asked for with their own session, so the database decides what is in it. Nothing of it is logged: an
 * error is its code alone.
 */
export async function GET(request: Request) {
  const { supabase, name, timezone } = await requireMember();
  const now = new Date();
  const { data } = await supabase.auth.getSession();
  const answer = await ask(data.session?.access_token ?? "", request.signal);
  if (!answer) redirect(EXPORT_FAILED);

  const file = exportZip(answer, { name, now, timeZone: timezone });
  const next = async () => {
    try {
      return await file.next();
    } catch (error) {
      if (!request.signal.aborted) log(codeOf(error));
      return null;
    }
  };
  // Nothing is sent before the first of the data is packed: until then a failure still leads back to the page.
  const begun = [await next(), await next()];
  if (begun.includes(null)) redirect(EXPORT_FAILED);

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const piece = begun.shift() ?? (await next());
      // Without the error itself, which may quote what was being read. The browser sees a download that failed.
      if (!piece) controller.error(new Error("export failed"));
      else if (piece.done) controller.close();
      else controller.enqueue(piece.value);
    },
    async cancel() {
      await file.return(undefined).catch(() => {});
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${fileName(now, timezone)}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

/** The answer of `export_data` as it arrives; null when there is none. Not through the client of the app, which would hold it whole. */
async function ask(token: string, signal: AbortSignal) {
  const { url, key } = supabaseEnv();
  try {
    const response = await fetch(`${url}/rest/v1/rpc/export_data`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal,
    });
    if (response.ok && response.body) return response.body as unknown as AsyncIterable<Uint8Array>;
    const said = await response.json().catch(() => null);
    log(said?.code ?? response.status);
  } catch (error) {
    if (!signal.aborted) log(codeOf(error));
  }
  return null;
}

type Coded = { code?: unknown; cause?: { code?: unknown } };
const codeOf = (error: unknown) => (error as Coded).code ?? (error as Coded).cause?.code;
/** Only what looks like a code: a message may say what was read. */
const log = (code: unknown) => console.error("export failed", /^\w{1,40}$/.test(String(code ?? "")) ? String(code) : "unknown");
