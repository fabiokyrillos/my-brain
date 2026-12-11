"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseCitations } from "@/features/conversation-sources/contracts";
import { getOwnerTimeZone } from "@/features/profile/owner-timezone";
import { requireUser } from "@/lib/auth/require-user";
import { resolveLocale } from "@/lib/preferences";
import { formatLocalDate, localDateOf } from "@/lib/time/local-day";

import { importWriteRequest, parseImportSelection } from "./import/batch";
import { writeRequestFor } from "./proposal";

/**
 * The owner's decision on a household proposal (ADR-199): the one place in
 * this application that writes to Casa Amor Fluxo's records.
 *
 * ## What the client is trusted with
 *
 * A message id and one of three words (confirm, cancel, undo). Nothing else. The record is read back
 * from the server's own copy of the message that proposed it, under the
 * owner's session, so a tampered form can at most confirm or cancel a proposal
 * that really was made to this owner.
 *
 * One widening, for a batch read from a CSV file (ADR-209): confirming it also
 * sends which of its lines to write, a category for a line, and a default
 * origin or account. Each is checked against the stored proposal: a line it
 * holds, a category or origin its preview listed. Dates, descriptions and
 * amounts still come only from the stored proposal.
 *
 * ## What makes it safe to click twice
 *
 * Not this file. `casa.brain_apply_write` applies a request id at most once and
 * a cancelled id never, and returns what the first call did. This action calls
 * it and repeats its answer; it keeps no state of its own to fall out of step.
 *
 * ## What is validated where
 *
 * The plan was bounded when the proposal was made (`normalizeHouseholdPlan`),
 * the envelope is parsed again here, and the database checks every field once
 * more against the household's own records, under RLS, before it inserts. The
 * function has no dynamic SQL and takes no table, column or operator from the
 * request.
 */
const decisionSchema = z.object({
  messageId: z.uuid(),
  decision: z.enum(["confirm", "cancel", "undo"]),
});

export type HouseholdDecisionState =
  | { readonly status: "idle" }
  | { readonly status: "done" }
  /** The database refused the record as invalid; trying again cannot help. */
  | { readonly status: "refused" }
  /** The request did not complete; nothing changed and trying again is safe. */
  | { readonly status: "failed" }
  /** No proposal could be read from that message. */
  | { readonly status: "unavailable" }
  /** ADR-209: the batch selection names nothing to write, or something the proposal did not offer. */
  | { readonly status: "incomplete" };

type RpcResult = { data: unknown; error: { code?: string } | null };
type CasaClient = { schema(name: "casa"): { rpc(name: string, args?: Record<string, unknown>): PromiseLike<RpcResult> } };

export async function decideHouseholdProposal(
  _previous: HouseholdDecisionState,
  formData: FormData,
): Promise<HouseholdDecisionState> {
  const locale = resolveLocale(formData.get("locale"));
  const parsed = decisionSchema.safeParse({
    messageId: formData.get("messageId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) return { status: "unavailable" };

  const { supabase, user } = await requireUser(locale);

  // The proposal, from the server's own copy. RLS and the explicit owner
  // filter both hold: another account's message id reads as no row.
  const message = await supabase
    .from("conversation_messages")
    .select("id,conversation_id,role,citations")
    .eq("id", parsed.data.messageId)
    .eq("user_id", user.id)
    .eq("role", "assistant")
    .maybeSingle();
  if (message.error) return { status: "failed" };
  const proposal = message.data ? parseCitations(message.data.citations).householdProposal : undefined;
  if (!message.data || !proposal) return { status: "unavailable" };

  const timeZone = await getOwnerTimeZone();
  const today = formatLocalDate(localDateOf(new Date(), timeZone));
  let request: Record<string, unknown>;
  if (parsed.data.decision === "cancel") {
    request = { kind: "cancelled" };
  } else if (proposal.kind === "import_batch") {
    const selection = parseImportSelection(formData);
    const built = selection ? importWriteRequest(proposal, selection, today) : { ok: false as const };
    if (parsed.data.decision === "confirm" && !built.ok) return { status: "incomplete" };
    request = built.ok ? built.request : {};
  } else {
    request = writeRequestFor(proposal, today);
  }

  let result: RpcResult;
  try {
    const casa = (supabase as unknown as CasaClient).schema("casa");
    // ADR-202: undo names the request and nothing else. The database removes
    // exactly the row that request wrote, at most once, or refuses.
    result = parsed.data.decision === "undo"
      ? await casa.rpc("brain_undo_write", { p_request_id: proposal.id })
      : await casa.rpc("brain_apply_write", { p_request_id: proposal.id, p_request: request });
  } catch {
    return { status: "failed" };
  }
  if (result.error) {
    // 22023: the database checked the record and refused it. 23505: a
    // concurrent click got there first, so the page will show what it did.
    if (result.error.code === "23505") {
      revalidatePath(`/${locale}/app/chat/${message.data.conversation_id}`);
      return { status: "done" };
    }
    return { status: result.error.code === "22023" ? "refused" : "failed" };
  }

  revalidatePath(`/${locale}/app/chat/${message.data.conversation_id}`);
  // Hoje's household panel reads the same records.
  revalidatePath(`/${locale}/app`);
  return { status: "done" };
}
