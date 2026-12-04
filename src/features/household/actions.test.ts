import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { buildCitationsEnvelope, CHAT_REACH } from "@/features/conversation-sources/contracts";
import { decideHouseholdProposal } from "./actions";

/**
 * ADR-199. The one writer to Casa's records in this application.
 *
 * What these hold: the client names a message and a decision and nothing
 * else; the record comes from the server's own copy of that message; the
 * request id is the proposal's; and every way of not having a proposal ends
 * without a call to the database function.
 */
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: vi.fn() }));
vi.mock("@/features/profile/owner-timezone", () => ({ getOwnerTimeZone: vi.fn(async () => "America/Recife") }));

const messageId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const proposalId = "11111111-1111-4111-8111-111111111111";
const conversationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const proposal = { id: proposalId, kind: "expense", description: "Mercado", amount: 50, date: "2026-12-03", category: "Alimentação" };
const envelope = (extra: { householdProposal?: unknown } = {}) => ({
  // The real builder, so this stays the shape the chat turn stores.
  ...buildCitationsEnvelope({ retrievedAnyQualifyingSource: false, sources: [], reach: CHAT_REACH }),
  ...extra,
});

function session(options: {
  message?: { data: unknown; error: unknown };
  rpc?: { data: unknown; error: { code?: string } | null } | Error;
}) {
  const filters: [string, unknown][] = [];
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((column: string, value: unknown) => { filters.push([column, value]); return builder; }),
    maybeSingle: vi.fn(async () => options.message ?? { data: null, error: null }),
  };
  const rpc = vi.fn(async (_name: string, _args?: Record<string, unknown>) => {
    void _name;
    void _args;
    const answer = options.rpc ?? { data: { kind: "expense", already: false }, error: null };
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const schema = vi.fn(() => ({ rpc }));
  const from = vi.fn(() => builder);
  vi.mocked(requireUser).mockResolvedValue({ supabase: { from, schema }, user: { id: "user-1" } } as never);
  return { rpc, schema, from, filters };
}

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const stored = (citations: unknown) => ({ data: { id: messageId, conversation_id: conversationId, role: "assistant", citations }, error: null });

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
  vi.useFakeTimers({ now: new Date("2026-12-03T15:00:00Z") });
});

describe("decideHouseholdProposal (ADR-199)", () => {
  it("confirms with the record from the stored message, under the proposal's own id", async () => {
    const { rpc, schema, from, filters } = session({ message: stored(envelope({ householdProposal: proposal })) });
    const state = await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }));

    expect(state).toEqual({ status: "done" });
    expect(from).toHaveBeenCalledWith("conversation_messages");
    expect(filters).toEqual([["id", messageId], ["user_id", "user-1"], ["role", "assistant"]]);
    expect(schema).toHaveBeenCalledWith("casa");
    expect(rpc).toHaveBeenCalledWith("brain_apply_write", {
      p_request_id: proposalId,
      p_request: { kind: "expense", description: "Mercado", amount: 50, date: "2026-12-03", category: "Alimentação", today: "2026-12-03" },
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/pt-BR/app/chat/${conversationId}`);
    expect(revalidatePath).toHaveBeenCalledWith("/pt-BR/app");
  });

  it("ignores any record the form carries: only the stored one is written", async () => {
    const { rpc } = session({ message: stored(envelope({ householdProposal: proposal })) });
    await decideHouseholdProposal(
      { status: "idle" },
      form({ locale: "pt-BR", messageId, decision: "confirm", amount: "999999", description: "Outra coisa", category: "Viagem", id: "22222222-2222-4222-8222-222222222222" }),
    );
    expect(rpc.mock.calls[0]![1]).toMatchObject({ p_request_id: proposalId, p_request: { amount: 50, description: "Mercado" } });
  });

  it("cancels under the same id, so the proposal can never be applied afterwards", async () => {
    const { rpc } = session({ message: stored(envelope({ householdProposal: proposal })), rpc: { data: { kind: "cancelled", already: false }, error: null } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "cancel" }))).toEqual({ status: "done" });
    expect(rpc).toHaveBeenCalledWith("brain_apply_write", { p_request_id: proposalId, p_request: { kind: "cancelled" } });
  });

  it("undoes by naming the request and nothing else (ADR-202)", async () => {
    const { rpc } = session({ message: stored(envelope({ householdProposal: proposal })), rpc: { data: { kind: "expense", deleted: 1, restored: false, already: false }, error: null } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "undo" }))).toEqual({ status: "done" });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("brain_undo_write", { p_request_id: proposalId });
    expect(revalidatePath).toHaveBeenCalledWith("/pt-BR/app");
  });

  it("reports an undo the database refuses", async () => {
    session({ message: stored(envelope({ householdProposal: proposal })), rpc: { data: null, error: { code: "22023" } } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "undo" }))).toEqual({ status: "refused" });
  });

  it("writes nothing when there is no proposal to read", async () => {
    for (const message of [
      { data: null, error: null },
      stored(envelope()),
      stored(envelope({ householdProposal: { ...proposal, amount: -1 } })),
      stored("not an envelope"),
    ]) {
      const { rpc } = session({ message });
      expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "unavailable" });
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it("refuses a malformed form before it reads anything", async () => {
    for (const fields of [
      { locale: "pt-BR", messageId: "1", decision: "confirm" },
      { locale: "pt-BR", messageId, decision: "apply_all" },
      { locale: "pt-BR", decision: "confirm" },
    ]) {
      const { from, rpc } = session({});
      expect(await decideHouseholdProposal({ status: "idle" }, form(fields as Record<string, string>))).toEqual({ status: "unavailable" });
      expect(from).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it("tells a record the database refused from a request that did not complete", async () => {
    const message = stored(envelope({ householdProposal: proposal }));
    session({ message, rpc: { data: null, error: { code: "22023" } } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "refused" });
    session({ message, rpc: { data: null, error: { code: "PGRST202" } } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "failed" });
    session({ message, rpc: new Error("network") });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "failed" });
    session({ message: { data: null, error: { code: "500" } } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "failed" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("treats losing a race to a concurrent click as done: the page shows what the winner did", async () => {
    session({ message: stored(envelope({ householdProposal: proposal })), rpc: { data: null, error: { code: "23505" } } });
    expect(await decideHouseholdProposal({ status: "idle" }, form({ locale: "pt-BR", messageId, decision: "confirm" }))).toEqual({ status: "done" });
    expect(revalidatePath).toHaveBeenCalledWith(`/pt-BR/app/chat/${conversationId}`);
  });
});
