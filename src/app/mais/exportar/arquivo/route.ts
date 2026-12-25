import { redirect } from "next/navigation";
import { EXPORT_FAILED, fileName } from "@/lib/export";
import { exportZip } from "@/lib/export-file";
import { requireMember } from "@/lib/session";
import { supabaseEnv } from "@/lib/supabase/env";
import { logFailure, sendZip } from "../send";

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
  return sendZip(request, exportZip(answer, { name, now, timeZone: timezone }), { name: fileName(now, timezone), failed: EXPORT_FAILED });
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
    logFailure(said?.code ?? response.status);
  } catch (error) {
    if (!signal.aborted) logFailure(error);
  }
  return null;
}
