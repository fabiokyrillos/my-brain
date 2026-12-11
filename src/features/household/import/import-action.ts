"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { recordHouseholdImportTurn } from "@/features/chat/chat-turn";
import { getOwnerTimeZone } from "@/features/profile/owner-timezone";
import { requireUser } from "@/lib/auth/require-user";
import { resolveLocale } from "@/lib/preferences";
import { formatLocalDate, localDateOf } from "@/lib/time/local-day";

import { buildImportProposal, importAnswer, parseImportPreview, type ImportPreview } from "./batch";
import { decodeCsv, parseCsv } from "./csv";
import { cleanCell, MAX_IMPORT_BYTES, readCasaTemplate } from "./template";

/**
 * A CSV file the owner sends to Conversar (task 1.1, ADR-209).
 *
 * It reads the file, asks `casa.brain_import_preview` under his session what
 * each line would be, stores the batch as a proposal on a turn of the
 * conversation and goes to that turn. It writes no household record: the
 * owner's click on the proposal does, through `decideHouseholdProposal`.
 *
 * No model reads the file. Its text is data from start to end: split by
 * `csv.ts`, bounded and checked by `template.ts`, checked again by the
 * database. The file is not stored; its readable lines are, in the proposal.
 */
export type HouseholdImportError =
  | "file"
  | "empty"
  | "header"
  | "too_many_lines"
  | "no_lines"
  | "no_household"
  | "failed";

export type HouseholdImportState =
  | { readonly status: "idle" }
  | { readonly status: "error"; readonly reason: HouseholdImportError };

type RpcResult = { data: unknown; error: { code?: string } | null };
type CasaClient = { schema(name: "casa"): { rpc(name: string, args?: Record<string, unknown>): PromiseLike<RpcResult> } };

const refuse = (reason: HouseholdImportError): HouseholdImportState => ({ status: "error", reason });

export async function importHouseholdCsv(
  _previous: HouseholdImportState,
  formData: FormData,
): Promise<HouseholdImportState> {
  const locale = resolveLocale(formData.get("locale"));
  const rawConversation = formData.get("conversationId");
  const conversation = z.uuid().optional().safeParse(
    typeof rawConversation === "string" && rawConversation.length > 0 ? rawConversation : undefined,
  );
  if (!conversation.success) return refuse("failed");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_IMPORT_BYTES || !/\.csv$/i.test(file.name)) {
    return refuse("file");
  }

  const { supabase, user } = await requireUser(locale);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const today = formatLocalDate(localDateOf(new Date(), await getOwnerTimeZone()));
  const read = readCasaTemplate(parseCsv(decodeCsv(bytes)), today);
  if (!read.ok) return refuse(read.reason);
  if (read.lines.length === 0) return refuse("no_lines");

  let preview: ImportPreview | null;
  try {
    const result = await (supabase as unknown as CasaClient).schema("casa").rpc("brain_import_preview", {
      p_request: {
        kind: read.kind,
        today,
        sha256,
        lines: read.lines.map((line) => ({
          i: line.i,
          date: line.date,
          description: line.description,
          amount: line.amount,
          category: line.category ?? "",
        })),
      },
    });
    if (result.error) return refuse(result.error.code === "42501" ? "no_household" : "failed");
    preview = parseImportPreview(result.data);
  } catch {
    return refuse("failed");
  }
  if (!preview) return refuse("failed");

  // The name as the owner sees it in his files: no path, no control characters.
  const name = cleanCell(file.name.split(/[\\/]/).pop()).slice(0, 200) || "arquivo.csv";
  const proposal = buildImportProposal({
    id: randomUUID(),
    file: { name, sha256, kind: read.kind },
    lines: read.lines,
    rejected: read.rejected,
    preview,
  });
  if (!proposal) return refuse("failed");

  const recorded = await recordHouseholdImportTurn(supabase, {
    userId: user.id,
    conversationId: conversation.data,
    locale,
    fileName: name,
    answer: importAnswer(proposal, locale),
    proposal,
  });
  if (!recorded.ok) return refuse("failed");

  revalidatePath(`/${locale}/app/chat/${recorded.conversationId}`);
  redirect(`/${locale}/app/chat/${recorded.conversationId}`);
}
