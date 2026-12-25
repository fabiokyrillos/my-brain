import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXPORT } from "@/lib/export";
import { FILES_FAILED, filesName, filesZip } from "@/lib/export-files";
import { requireMember } from "@/lib/session";
import { readFiles } from "../read";
import { logFailure, sendZip } from "../send";
import { storedAs } from "./stored";

/** As long as the host lets an answer take. */
export const maxDuration = 300;

/**
 * The file of "Anexos e fotos": every file that a row the member may read names, as it is stored, made while it is sent to
 * their browser and kept nowhere. The rows and the files are both read with their own session. Nothing of it is logged: an
 * error is its code alone.
 */
export async function GET(request: Request) {
  const { supabase, name, timezone } = await requireMember();
  const files = await readFiles(supabase).catch((error) => {
    logFailure(error);
    redirect(FILES_FAILED);
  });
  if (files.length === 0) redirect(EXPORT);
  const now = new Date();
  const read = storedAs(await tokenFor(supabase, maxDuration), request.signal);
  return sendZip(request, filesZip(files, read, { name, now, timeZone: timezone }), { name: filesName(now, timezone), failed: FILES_FAILED });
}

/** The member's token, good for as long as the answer may take: nobody can be given a new one once it is on its way. */
async function tokenFor(db: SupabaseClient, seconds: number) {
  const { data } = await db.auth.getSession();
  if ((data.session?.expires_at ?? 0) > Date.now() / 1000 + seconds) return data.session!.access_token;
  const { data: renewed } = await db.auth.refreshSession();
  return (renewed.session ?? data.session)?.access_token ?? "";
}
