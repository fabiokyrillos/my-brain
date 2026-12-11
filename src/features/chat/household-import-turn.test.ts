import { describe, expect, it, vi } from "vitest";

import { parseCitations } from "@/features/conversation-sources/contracts";
import type { ImportBatchProposal } from "@/features/household/import/batch";
import { recordHouseholdImportTurn } from "./chat-turn";

/**
 * Task 1.1 (ADR-209). A CSV batch as a turn of the conversation: the owner's
 * line naming the file, the assistant's fixed sentence with the proposal in
 * its envelope, and an audit row saying no model was called.
 */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/ai", () => ({ getAIProvider: vi.fn() }));
vi.mock("@/lib/ai/usage", () => ({ recordAIUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/byok/gate", () => ({ openAiGate: vi.fn(), gateMessageKey: vi.fn() }));
vi.mock("@/features/rate-limits/server", () => ({ admitRateLimitedOperation: vi.fn() }));
vi.mock("@/features/calendar/calendar-projection", () => ({ requireProfileTimeZone: vi.fn(), loadCalendarProjection: vi.fn() }));

const conversationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const proposal: ImportBatchProposal = {
  id: "22222222-2222-4222-8222-222222222222",
  kind: "import_batch",
  file: { name: "dezembro.csv", sha256: "c".repeat(64), kind: "expense" },
  lines: [
    { i: 2, date: "2026-12-01", description: "Uber", amount: 15.5, fileCategory: null, category: "Transporte", basis: "word",
      suggestion: null, type: "Despesa", origin: null, account: null, provider: null, duplicate: null },
  ],
  rejected: [],
  rejectedCount: 0,
  summary: { lines: 1, count: 1, total: 15.5, duplicates: { count: 0, total: 0 }, uncategorized: 0, by_category: [{ category: "Transporte", count: 1, total: 15.5 }] },
  vocabulary: { categories: ["Transporte"], origins: ["Conta da Casa"], accounts: [] },
  already: null,
};

function fakeSupabase(options: { owned?: boolean; failOn?: string } = {}) {
  const inserts: [string, Record<string, unknown>][] = [];
  const from = vi.fn((table: string) => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      maybeSingle: vi.fn(async () => ({ data: options.owned === false ? null : { id: conversationId }, error: null })),
      single: vi.fn(async () => ({ data: { id: conversationId }, error: null })),
      update: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })),
      insert: vi.fn((row: Record<string, unknown>) => {
        inserts.push([table, row]);
        const error = options.failOn === `${table}:${String(row.role ?? "")}` ? { code: "500" } : null;
        const result = Promise.resolve({ error });
        return Object.assign(result, { select: () => ({ single: async () => ({ data: { id: conversationId }, error: null }) }) });
      }),
    };
    return builder;
  });
  return { supabase: { from } as never, inserts };
}

const input = { userId: "user-1", locale: "pt-BR" as const, fileName: "dezembro.csv", answer: "Li **dezembro.csv**.", proposal };

describe("recordHouseholdImportTurn", () => {
  it("writes the owner's line, the answer with the proposal, and an audit row naming no model", async () => {
    const { supabase, inserts } = fakeSupabase();
    expect(await recordHouseholdImportTurn(supabase, { ...input, conversationId })).toEqual({ ok: true, conversationId });

    const [asked, answered, audit] = inserts;
    expect(asked).toEqual(["conversation_messages", { user_id: "user-1", conversation_id: conversationId, role: "user", content: "📎 dezembro.csv" }]);
    expect(answered?.[1]).toMatchObject({ role: "assistant", content: "Li **dezembro.csv**.", model: null });
    expect(parseCitations(answered?.[1].citations).householdProposal).toEqual(proposal);
    expect(audit?.[0]).toBe("audit_logs");
    expect(audit?.[1]).toMatchObject({ action_type: "chat_answered", after_state: { model: null, route: "household_import", proposal_kind: "import_batch" } });
  });

  it("starts a conversation titled by the file when none is named", async () => {
    const { supabase, inserts } = fakeSupabase();
    await recordHouseholdImportTurn(supabase, { ...input, conversationId: undefined });
    expect(inserts[0]).toEqual(["conversations", { user_id: "user-1", title: "📎 dezembro.csv", locale: "pt-BR" }]);
  });

  it("writes nothing to a conversation the owner cannot read", async () => {
    const { supabase, inserts } = fakeSupabase({ owned: false });
    expect(await recordHouseholdImportTurn(supabase, { ...input, conversationId })).toEqual({ ok: false });
    expect(inserts).toEqual([]);
  });

  it("is not ok when the answer could not be saved", async () => {
    const { supabase } = fakeSupabase({ failOn: "conversation_messages:assistant" });
    expect(await recordHouseholdImportTurn(supabase, { ...input, conversationId })).toEqual({ ok: false });
  });
});
