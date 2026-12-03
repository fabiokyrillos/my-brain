import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { getAIProvider } from "@/lib/ai";
import { admitRateLimitedOperation } from "@/features/rate-limits/server";
import { loadCalendarProjection } from "@/features/calendar/calendar-projection";
import { openAiGate } from "@/lib/byok/gate";
import { recordAIUsage } from "@/lib/ai/usage";
import { sendChatMessage } from "./actions";

// The chat slice had no tests at all before the pre-2E hardening pass — not for
// its grounding guarantee, not for its error paths. These cover the two things
// that pass changed: every action result is now localized (they used to be
// Portuguese-only, reaching English users verbatim), and citation hydration no
// longer depends on a non-null assertion coupled to provider stripping
// behaviour across the AIProvider portability seam.

// `agent-identity` begins `import "server-only"`, which throws in this jsdom
// environment. The name it resolves is not what these cases are about.

// The BYOK gate is mocked open here: these suites exercise their own feature's
// logic, not credential resolution. The gate's real behaviour -- including that
// a closed gate makes NO provider call (matrix case 12) -- is exercised against
// the real module in src/lib/byok/gate.test.ts.
vi.mock("@/lib/byok/gate", () => ({
  openAiGate: vi.fn(async () => ({
    ok: true,
    credential: { outcome: "resolved", secret: { expose: () => "sk-test" }, provider: "openai", keyVersion: 1 },
  })),
  gateMessageKey: (reason: string) => (reason === "credential_required" ? "credentialRequired" : "credentialUnreadable"),
}));
vi.mock("@/features/profile/agent-identity", () => ({ getAgentName: vi.fn(async () => "Brain") }));
// 2H-RATE-001. Admitted by default, so the cases below keep testing grounding
// and localization rather than the ceiling; the refusal case flips it.
vi.mock("@/features/rate-limits/server", () => ({
  admitRateLimitedOperation: vi.fn(async () => ({ ok: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  RedirectType: { push: "push", replace: "replace" },
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  // Reached only by a failing turn; the real one rethrows framework signals,
  // and none of these failures is one.
  unstable_rethrow: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/ai", () => ({ getAIProvider: vi.fn() }));
vi.mock("@/lib/ai/usage", () => ({ recordAIUsage: vi.fn(async () => undefined) }));
// Life Brain B.1. The agenda answer reads the calendar projection; its own
// suite (`agenda-answer.test.ts`) covers the composition, so here it is a
// fixture and the property under test is what the action does around it.
vi.mock("server-only", () => ({}));
vi.mock("@/features/calendar/calendar-projection", () => ({
  requireProfileTimeZone: vi.fn(async () => "America/Sao_Paulo"),
  loadCalendarProjection: vi.fn(),
}));

const userId = "11111111-1111-4111-8111-111111111111";
const conversationId = "22222222-2222-4222-8222-222222222222";

const idleState = { status: "idle" as const, message: "" };

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  data.set("locale", "pt-BR");
  data.set("question", "O que ficou pendente com a Ana?");
  for (const [key, value] of Object.entries(overrides)) data.set(key, value);
  return data;
}

type ChatStub = {
  citedSourceIds: string[];
  matches?: { source_type: "entry" | "memory"; source_id: string; content: string; similarity: number; occurred_at: string }[];
  /** The validity windows `memoriesInForce` will read back for the matched ids. */
  memoryRows?: { id: string; valid_from: string | null; valid_until: string | null }[];
  memoryLookupFails?: boolean;
  /** ADR-194: the audit row after an answer fails to save. */
  auditFails?: boolean;
  /** Earlier turns of an existing conversation (B.0), newest first as the query returns them. */
  history?: { role: string; content: string; citations?: unknown }[];
  /** Life Brain B.2: what the title match over tasks and reminders returns, and their sources' levels. */
  structured?: {
    tasks?: Record<string, unknown>[];
    reminders?: Record<string, unknown>[];
    entries?: { id: string; sensitivity: string }[];
  };
  /** Life Brain B.4: a matched source's classification (default `normal`). */
  levels?: Record<string, string>;
  /** Life Brain B.4: the area links the current readings carry, and their contexts. */
  areaLinks?: { entry_id: string; interpretation_id: string; entity_id: string }[];
  contexts?: { id: string; kind: string }[];
};

/** A query builder whose every filter returns itself and which resolves to `result`. */
function chain(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "neq", "in", "or", "order", "limit"]) builder[method] = () => builder;
  builder.then = (resolve: (value: unknown) => unknown) => resolve(result);
  return builder;
}

let insertedAssistantMessage: Record<string, unknown> | null = null;
let insertedAudit: Record<string, unknown> | null = null;
/** Every assistant row, in order — an answer and a failure mark are both assistant rows (ADR-194). */
let assistantRows: Record<string, unknown>[] = [];

function stubSupabase(options: { user: { id: string } | null } & ChatStub) {
  insertedAssistantMessage = null;
  insertedAudit = null;
  assistantRows = [];

  const from = vi.fn((table: string) => {
    if (table === "account_lifecycle") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { status: "active" }, error: null }) }) }),
      };
    }
    if (table === "conversations") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: conversationId }, error: null }) }) }),
        insert: () => ({
          select: () => ({ single: async () => ({ data: { id: conversationId }, error: null }) }),
        }),
        update: () => ({ eq: async () => ({ data: null, error: null }) }),
      };
    }
    if (table === "conversation_messages") {
      return {
        select: () => ({
          eq: () => ({ order: () => ({ limit: async () => ({ data: options.history ?? [], error: null }) }) }),
        }),
        insert: async (payload: Record<string, unknown>) => {
          if (payload.role === "assistant") {
            insertedAssistantMessage = payload;
            assistantRows.push(payload);
          }
          return { data: null, error: null };
        },
      };
    }
    if (table === "agent_preferences" || table === "profiles") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      };
    }
    if (table === "audit_logs") {
      return {
        insert: async (payload: Record<string, unknown>) => {
          insertedAudit = payload;
          return options.auditFails ? { data: null, error: { message: "audit unavailable" } } : { data: null, error: null };
        },
      };
    }
    if (table === "tasks" || table === "reminders") {
      return chain({ data: options.structured?.[table] ?? [], error: null });
    }
    if (table === "entries") {
      // The structured sources' levels, and (B.4) the matched entries' own
      // classification with a current reading id the area links can name.
      const matched = (options.matches ?? [])
        .filter((match) => match.source_type === "entry")
        .map((match) => ({ id: match.source_id, sensitivity: options.levels?.[match.source_id] ?? "normal", current_interpretation_id: `i-${match.source_id}` }));
      return chain({ data: [...(options.structured?.entries ?? []), ...matched], error: null });
    }
    if (table === "entry_entities") return chain({ data: options.areaLinks ?? [], error: null });
    if (table === "contexts") return chain({ data: options.contexts ?? [], error: null });
    if (table === "memories") {
      return {
        select: (columns: string) =>
          columns.includes("sensitivity")
            ? chain({
              data: (options.memoryRows ?? []).map((row) => ({ id: row.id, sensitivity: options.levels?.[row.id] ?? "normal", source_entry_id: null })),
              error: null,
            })
            : {
              in: async () =>
                options.memoryLookupFails
                  ? { data: null, error: { message: "lookup failed" } }
                  : { data: options.memoryRows ?? [], error: null },
            },
      };
    }
    throw new Error(`unexpected table ${table}`);
  });

  return {
    auth: { getUser: async () => ({ data: { user: options.user }, error: null }) },
    from,
    rpc: vi.fn(async () => ({ data: options.matches ?? [], error: null })),
  };
}

function stubProvider(citedSourceIds: string[]) {
  return {
    id: "openai",
    embedText: async () => ({ embedding: [0.1], model: "text-embedding-3-small", inputTokens: 1, outputTokens: 0 }),
    answerFromKnowledge: async () => ({
      answer: "Resposta fundamentada.",
      citedSourceIds,
      model: "gpt-5.6-terra",
      inputTokens: 10,
      outputTokens: 5,
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  insertedAssistantMessage = null;
});

describe("sendChatMessage localized failures", () => {
  it("rejects an empty question in Portuguese", async () => {
    const result = await sendChatMessage(idleState, form({ question: "   " }));
    expect(result).toEqual({ status: "error", message: "Escreva uma pergunta válida." });
  });

  it("rejects an empty question in English", async () => {
    const result = await sendChatMessage(idleState, form({ question: "   ", locale: "en" }));
    expect(result).toEqual({ status: "error", message: "Write a valid question." });
  });

  it("localizes the validation failure even when the locale field itself is invalid", async () => {
    const result = await sendChatMessage(idleState, form({ question: "   ", locale: "en-GB" }));
    // An unrecognized locale falls back to the default, never to a mixed-locale
    // response.
    expect(result).toEqual({ status: "error", message: "Escreva uma pergunta válida." });
  });

  it("reports an expired session in the caller's locale", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: null, citedSourceIds: [] }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );

    await expect(sendChatMessage(idleState, form({ locale: "en" }))).resolves.toEqual({
      status: "error",
      message: "Your session expired.",
    });
    await expect(sendChatMessage(idleState, form())).resolves.toEqual({
      status: "error",
      message: "Sua sessão expirou.",
    });
  });
});

describe("2H-RATE-001: the AI ceiling refuses before any provider call", () => {
  it("reports the refusal in the caller's locale and reaches no network", async () => {
    // The property that matters is not the sentence, it is the ordering: the
    // admission sits after the BYOK gate and before `getAIProvider`, so a
    // refused turn costs the user's key nothing.
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds: [] }) as unknown as Awaited<
        ReturnType<typeof createClient>
      >,
    );
    vi.mocked(admitRateLimitedOperation).mockResolvedValueOnce({
      ok: false,
      refusal: "RATE_LIMIT_AI",
      message: "Ritmo de uso da IA atingido. …",
    });

    const result = await sendChatMessage(idleState, form());

    expect(result.status).toBe("error");
    expect(result.message).toContain("Ritmo de uso da IA atingido");
    expect(getAIProvider).not.toHaveBeenCalled();
    // ADR-194: the refusal is the thread's reply, so a reload does not show "pensando".
    expect(insertedAssistantMessage).toMatchObject({ content: result.message, citations: { turn: "failed", failure: "quota", reference: null } });
  });
});

describe("ADR-194: a failed turn leaves a mark, and only when no answer was saved", () => {
  it("leaves no mark when the answer was saved and only the audit after it failed", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({
        user: { id: userId },
        citedSourceIds: [],
        matches: [{ source_type: "entry", source_id: "33333333-3333-4333-8333-333333333333", content: "Ana", similarity: 0.9, occurred_at: "2026-11-01T10:00:00Z" }],
        auditFails: true,
      }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    vi.mocked(getAIProvider).mockReturnValue(stubProvider([]) as unknown as ReturnType<typeof getAIProvider>);

    const result = await sendChatMessage(idleState, form());

    expect(result.status).toBe("error");
    expect(assistantRows).toHaveLength(1);
    expect(assistantRows[0]!.citations).not.toMatchObject({ turn: "failed" });
  });

  it("does not count an earlier failure mark as an earlier turn (LB-B-008)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({
        user: { id: userId },
        citedSourceIds: [],
        matches: [],
        // The conversation's only earlier row is a failure mark: excluded, it
        // leaves no earlier turn, so zero sources get the fixed answer.
        history: [
          { role: "assistant", content: "Não foi possível responder agora.", citations: { v: "2026-11-17.1", turn: "failed", failure: "provider", reference: null } },
        ],
      }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    vi.mocked(getAIProvider).mockReturnValue(stubProvider([]) as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form({ conversationId }))).rejects.toThrow("NEXT_REDIRECT");

    expect(insertedAudit).toMatchObject({ after_state: { route: "no_evidence" } });
    expect(recordAIUsage).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ operation: "chat" }));
  });
});

describe("sendChatMessage memory lifecycle filtering", () => {
  const memoryId = "44444444-4444-4444-8444-444444444444";
  const entryIdMatch = "33333333-3333-4333-8333-333333333333";
  const matches = [
    {
      source_type: "memory" as const,
      source_id: memoryId,
      content: "Prefiro reuniões pela manhã.",
      similarity: 0.9,
      occurred_at: "2026-07-20T10:00:00Z",
    },
    {
      source_type: "entry" as const,
      source_id: entryIdMatch,
      content: "Conteúdo da entrada sobre a Ana.",
      similarity: 0.8,
      occurred_at: "2026-07-20T10:00:00Z",
    },
  ];

  async function run(stub: Partial<ChatStub>) {
    const citedSourceIds = [`memory:${memoryId}`, `entry:${entryIdMatch}`];
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds, matches, ...stub }) as unknown as Awaited<
        ReturnType<typeof createClient>
      >,
    );
    vi.mocked(getAIProvider).mockReturnValue(
      stubProvider(citedSourceIds) as unknown as ReturnType<typeof getAIProvider>,
    );
    await expect(sendChatMessage(idleState, form())).rejects.toThrow("NEXT_REDIRECT");
    return insertedAssistantMessage;
  }

  /**
   * Reads the envelope slice 2K.4 introduced.
   *
   * `citations` stopped being an array of `{…, excerpt}` and became a versioned
   * object carrying references, the reach, and what **retrieval** found —
   * because an empty array could not distinguish "nothing was retrieved" from
   * "sources were retrieved and the model cited none" (measured in 2K.0).
   */
  function citedTypes(message: Record<string, unknown> | null): string[] {
    const envelope = message?.citations as { sources?: { type: string }[] } | undefined;
    return envelope?.sources?.map((item) => item.type) ?? [];
  }

  it("keeps a memory that is still in force", async () => {
    const message = await run({
      memoryRows: [{ id: memoryId, valid_from: null, valid_until: null }],
    });

    expect(citedTypes(message)).toEqual(["memory", "entry"]);
  });

  // This is the assertion that makes "Archive" mean something. Without the
  // filter the RPC returns the row on `embedding is not null` alone, and the
  // assistant would keep quoting a fact the owner explicitly retired.
  it("excludes a memory the owner archived, and says so without a count", async () => {
    const message = await run({
      memoryRows: [{ id: memoryId, valid_from: null, valid_until: "2026-01-01T00:00:00Z" }],
    });

    expect(citedTypes(message)).toEqual(["entry"]);
    /*
     * `2K-EXPL-004`. The exclusion used to be computed and thrown away, so
     * the user could not tell "found nothing" from "found something and
     * rejected it". It is now disclosed — as a boolean, never as a number,
     * because a rate is a count over repeated queries (T-2K-04).
     */
    const envelope = message?.citations as { explanation: Record<string, boolean> };
    expect(envelope.explanation.archivedMemoriesExcluded).toBe(true);
    expect(Object.values(envelope.explanation).every((v) => typeof v === "boolean")).toBe(true);
  });

  it("discloses nothing archived when every retrieved memory was in force", async () => {
    // The positive control for the assertion above: without it, "discloses
    // an exclusion" is satisfied by a flag that is always true.
    const message = await run({
      memoryRows: [{ id: memoryId, valid_from: null, valid_until: null }],
    });

    const envelope = message?.citations as { explanation: Record<string, boolean> };
    expect(envelope.explanation.archivedMemoriesExcluded).toBe(false);
  });

  it("excludes a memory whose validity has not started yet", async () => {
    const message = await run({
      memoryRows: [{ id: memoryId, valid_from: "2099-01-01T00:00:00Z", valid_until: null }],
    });

    expect(citedTypes(message)).toEqual(["entry"]);
  });

  // Failing closed: citing a fact that may have been retracted is the worse
  // error, and an entry match is unaffected because entries have no window.
  it("excludes memories when the validity lookup fails, and keeps entries", async () => {
    const message = await run({ memoryLookupFails: true });

    expect(citedTypes(message)).toEqual(["entry"]);
  });
});

describe("sendChatMessage citation hydration", () => {
  const matches = [
    {
      source_type: "entry" as const,
      source_id: "33333333-3333-4333-8333-333333333333",
      content: "Conteúdo da entrada sobre a Ana.",
      similarity: 0.8,
      occurred_at: "2026-07-20T10:00:00Z",
    },
  ];

  async function run(citedSourceIds: string[]) {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds, matches }) as unknown as Awaited<
        ReturnType<typeof createClient>
      >,
    );
    vi.mocked(getAIProvider).mockReturnValue(
      stubProvider(citedSourceIds) as unknown as ReturnType<typeof getAIProvider>,
    );

    // The action ends in redirect(), which the mock turns into a throw.
    await expect(sendChatMessage(idleState, form())).rejects.toThrow("NEXT_REDIRECT");
    return insertedAssistantMessage;
  }

  it("replaces the history entry rather than pushing one (ADR-177)", async () => {
    const { redirect } = await import("next/navigation");
    vi.mocked(redirect).mockClear();
    await run(["entry:33333333-3333-4333-8333-333333333333"]);
    expect(vi.mocked(redirect)).toHaveBeenCalledWith(expect.stringMatching(/\/app\/chat\/[0-9a-f-]{36}$/), "replace");
  });

  it("hydrates a cited source that is present", async () => {
    const message = await run(["entry:33333333-3333-4333-8333-333333333333"]);

    expect(message?.citations).toEqual({
      v: "2026-08-09.1",
      evidence: "evidenced",
      reach: ["entry", "memory", "task", "reminder"],
      sources: [
        {
          id: "entry:33333333-3333-4333-8333-333333333333",
          type: "entry",
          sourceId: "33333333-3333-4333-8333-333333333333",
          support: "direct_record",
        },
      ],
      // `2K-EXPL-003/004`: two booleans, never a count. This turn had one
      // match, it cleared the floor, and no memory was archived.
      explanation: { weakMatchesExcluded: false, archivedMemoriesExcluded: false },
    });
    // `2K-PRIVACY-003`: no copy of the content is persisted any more.
    expect(JSON.stringify(message?.citations)).not.toContain("Conteúdo da entrada");
  });

  it("drops a cited id with no matching source instead of throwing", async () => {
    // This is the regression the non-null assertion could not survive: if the
    // provider's deterministic stripping ever weakens, the action used to throw
    // a TypeError mid-conversation.
    const message = await run([
      "entry:33333333-3333-4333-8333-333333333333",
      "memory:99999999-9999-4999-8999-999999999999",
    ]);

    expect(message?.citations).toEqual({
      v: "2026-08-09.1",
      evidence: "evidenced",
      reach: ["entry", "memory", "task", "reminder"],
      sources: [
        {
          id: "entry:33333333-3333-4333-8333-333333333333",
          type: "entry",
          sourceId: "33333333-3333-4333-8333-333333333333",
          support: "direct_record",
        },
      ],
      // `2K-EXPL-003/004`: two booleans, never a count. This turn had one
      // match, it cleared the floor, and no memory was archived.
      explanation: { weakMatchesExcluded: false, archivedMemoriesExcluded: false },
    });
    // `2K-PRIVACY-003`: no copy of the content is persisted any more.
    expect(JSON.stringify(message?.citations)).not.toContain("Conteúdo da entrada");
  });

  it("drops a malformed cited id that carries no source id", async () => {
    const message = await run(["entry:33333333-3333-4333-8333-333333333333", "entry"]);

    expect((message?.citations as { sources: unknown[] }).sources).toHaveLength(1);
  });

  it("records the answer with no citations when every cited id is fabricated", async () => {
    const message = await run(["memory:99999999-9999-4999-8999-999999999999"]);

    const envelope = message?.citations as { sources: unknown[]; evidence: string };
    expect(envelope.sources).toEqual([]);
    /*
     * `2K-SRC-005`, and the reason the envelope exists.
     *
     * Every cited id was fabricated, so no reference survives — but retrieval
     * DID find a qualifying source. Deriving insufficiency from the empty array
     * would report "I had nothing", which is the opposite of what happened.
     */
    expect(envelope.evidence).toBe("evidenced");
    expect(message?.content).toBe("Resposta fundamentada.");
  });
});

describe("Life Brain B.1: an agenda question is answered without a model (LB-B-005)", () => {
  const TASK = "55555555-5555-4555-8555-555555555555";

  function agendaProjection(items: Record<string, unknown>[]) {
    return {
      // `joinedReminders` is required on the view since Life Brain A.4.
      days: [{ date: "2026-11-01", isToday: false, inPeriod: true, items: items.map((item) => ({ joinedReminders: [], span: null, ...item })) }],
      timezone: "America/Sao_Paulo",
      rangeStart: { year: 2026, month: 11, day: 1 },
      rangeEnd: { year: 2026, month: 11, day: 1 },
      failedLanes: [],
      itemCount: items.length,
    };
  }

  async function ask(question: string, items: Record<string, unknown>[]) {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds: [] }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    vi.mocked(loadCalendarProjection).mockResolvedValue(
      agendaProjection(items) as unknown as Awaited<ReturnType<typeof loadCalendarProjection>>,
    );
    await expect(sendChatMessage(idleState, form({ question }))).rejects.toThrow("NEXT_REDIRECT");
    return insertedAssistantMessage;
  }

  it("persists the answer from the projection and spends nothing", async () => {
    const message = await ask("O que tenho amanhã?", [{
      id: `deadline:${TASK}`,
      lane: "deadline",
      commitment: "committed",
      at: "2026-11-01T13:00:00.000Z",
      date: "2026-11-01",
      title: "Enviar o relatório",
      sensitivity: { kind: "undetermined" },
      href: null,
      elapsed: false,
      reschedule: null,
      repeats: null,
    }]);

    expect(message?.content).toContain("Enviar o relatório");
    expect(message?.model).toBeNull();
    expect(message).not.toHaveProperty("input_tokens");
    expect((message?.citations as { reach: string[]; sources: { id: string }[] }).reach).toEqual(["task", "reminder"]);
    expect((message?.citations as { sources: { id: string }[] }).sources.map((s) => s.id)).toEqual([`task:${TASK}`]);

    // Nothing to charge: no gate, no slot, no provider, no ledger row.
    expect(openAiGate).not.toHaveBeenCalled();
    expect(admitRateLimitedOperation).not.toHaveBeenCalled();
    expect(getAIProvider).not.toHaveBeenCalled();
    expect(recordAIUsage).not.toHaveBeenCalled();

    // Still an audited automatic answer, naming the route it took.
    expect(insertedAudit).toMatchObject({
      action_type: "chat_answered",
      entity_id: conversationId,
      actor: "agent",
      after_state: { cited_source_ids: [`task:${TASK}`], model: null, route: "agenda" },
    });
  });

  it("answers an empty window with the fixed sentence, still without a model", async () => {
    const message = await ask("O que tenho amanhã?", []);

    expect(message?.content).toBe("Não encontrei nada na sua agenda amanhã.");
    expect((message?.citations as { evidence: string }).evidence).toBe("no_qualifying_evidence");
    expect(getAIProvider).not.toHaveBeenCalled();
    expect(recordAIUsage).not.toHaveBeenCalled();
  });

  it("reports a projection fault as a recorded chat failure, never as an empty day", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds: [] }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    vi.mocked(loadCalendarProjection).mockRejectedValue(new Error("the calendar could not read the profile time zone"));

    const result = await sendChatMessage(idleState, form({ question: "O que tenho amanhã?" }));

    expect(result.status).toBe("error");
    // ADR-194: the failure is left in the thread as a mark, never as an empty day.
    expect(assistantRows).toHaveLength(1);
    expect(insertedAssistantMessage).toMatchObject({ role: "assistant", content: result.message, model: null, citations: { turn: "failed", failure: result.failure } });
    expect(getAIProvider).not.toHaveBeenCalled();
  });

  it("leaves a question that is not about the agenda to the knowledge path", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({
        user: { id: userId },
        citedSourceIds: [],
        matches: [{ source_type: "entry", source_id: TASK, content: "x", similarity: 0.9, occurred_at: "2026-07-20T10:00:00Z" }],
      }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    vi.mocked(getAIProvider).mockReturnValue(stubProvider([]) as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form())).rejects.toThrow("NEXT_REDIRECT");

    expect(loadCalendarProjection).not.toHaveBeenCalled();
    expect(getAIProvider).toHaveBeenCalled();
  });
});

describe("Life Brain B.2: tasks and reminders are knowledge sources (LB-B-006)", () => {
  const TASK = "44444444-4444-4444-8444-444444444444";
  const REMINDER = "55555555-5555-4555-8555-555555555555";
  const SECRET = "66666666-6666-4666-8666-666666666666";

  function provider(cited: string[]) {
    const answerFromKnowledge = vi.fn<(input: { sources: { id: string; content: string }[] }) => Promise<{
      answer: string; citedSourceIds: string[]; model: string; inputTokens: number; outputTokens: number;
    }>>(async () => ({
      answer: "Falta o exame de sangue, até sexta.",
      citedSourceIds: cited,
      model: "gpt-5.6-terra",
      inputTokens: 10,
      outputTokens: 5,
    }));
    return {
      answerFromKnowledge,
      value: {
        id: "openai",
        embedText: async () => ({ embedding: [0.1], model: "text-embedding-3-small", inputTokens: 1, outputTokens: 0 }),
        answerFromKnowledge,
      },
    };
  }

  function supabaseWith(structured: NonNullable<ChatStub["structured"]>) {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds: [], matches: [], structured }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
  }

  it("answers from a task the vector search could not see, and cites it content-free", async () => {
    supabaseWith({
      tasks: [{ id: TASK, title: "Exame de sangue", status: "todo", due_at: "2026-11-06T23:59:59-03:00", planned_at: null, source_entry_id: null, created_at: "2026-11-02T12:00:00Z" }],
      reminders: [{ id: REMINDER, title: "Levar pedido do exame", remind_at: "2026-11-06T11:00:00Z", status: "scheduled", entry_id: null, created_at: "2026-11-02T12:00:00Z" }],
    });
    const stub = provider([`task:${TASK}`, `reminder:${REMINDER}`]);
    vi.mocked(getAIProvider).mockReturnValue(stub.value as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form({ question: "Quais exames estão pendentes?" }))).rejects.toThrow("NEXT_REDIRECT");

    // Zero vector matches no longer means "nothing": the title match found two.
    expect(stub.answerFromKnowledge).toHaveBeenCalledTimes(1);
    const sent = stub.answerFromKnowledge.mock.calls[0]![0].sources;
    expect(sent.map((source) => source.id)).toEqual([`task:${TASK}`, `reminder:${REMINDER}`]);
    expect(sent[0]!.content).toContain("Situação: a fazer");

    const citations = insertedAssistantMessage?.citations as { reach: string[]; evidence: string; sources: Record<string, string>[] };
    expect(citations.evidence).toBe("evidenced");
    expect(citations.reach).toEqual(["entry", "memory", "task", "reminder"]);
    expect(citations.sources).toEqual([
      { id: `task:${TASK}`, type: "task", sourceId: TASK, support: "product_state" },
      { id: `reminder:${REMINDER}`, type: "reminder", sourceId: REMINDER, support: "product_state" },
    ]);
    // `2K-PRIVACY-003`: the reference carries no title.
    expect(JSON.stringify(citations)).not.toContain("Exame de sangue");
  });

  it("sends the model a task whose source entry is highly sensitive", async () => {
    supabaseWith({
      tasks: [{ id: SECRET, title: "Exame da biópsia", status: "todo", due_at: null, planned_at: null, source_entry_id: "e-secret", created_at: "2026-11-02T12:00:00Z" }],
      entries: [{ id: "e-secret", sensitivity: "highly_sensitive" }],
    });
    const stub = provider([]);
    vi.mocked(getAIProvider).mockReturnValue(stub.value as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form({ question: "Quais exames estão pendentes?" }))).rejects.toThrow("NEXT_REDIRECT");

    // Life Brain E.8 (ADR-178): nothing is withheld from the owner's own
    // chat, so the task reaches the prompt like any other.
    expect(stub.answerFromKnowledge).toHaveBeenCalledTimes(1);
    const sent = stub.answerFromKnowledge.mock.calls[0]![0].sources;
    expect(sent.map((source) => source.id)).toEqual([`task:${SECRET}`]);
  });
});

describe("Life Brain B.1: zero sources answers 'não encontrei' without the answer call (LB-B-008)", () => {
  function provider() {
    const answerFromKnowledge = vi.fn(async () => ({
      answer: "Resposta do modelo.",
      citedSourceIds: [],
      model: "gpt-5.6-terra",
      inputTokens: 10,
      outputTokens: 5,
    }));
    return {
      answerFromKnowledge,
      value: {
        id: "openai",
        embedText: async () => ({ embedding: [0.1], model: "text-embedding-3-small", inputTokens: 1, outputTokens: 0 }),
        answerFromKnowledge,
      },
    };
  }

  it("persists the fixed sentence with no qualifying evidence and charges only the embedding", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({ user: { id: userId }, citedSourceIds: [], matches: [] }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    const stub = provider();
    vi.mocked(getAIProvider).mockReturnValue(stub.value as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form({ locale: "en" }))).rejects.toThrow("NEXT_REDIRECT");

    expect(stub.answerFromKnowledge).not.toHaveBeenCalled();
    // The embedding is how "nothing" was learned, so its row stays; the answer
    // row is the one that disappears.
    expect(vi.mocked(recordAIUsage).mock.calls.map(([, usage]) => usage.operation)).toEqual(["semantic_search"]);
    expect(insertedAssistantMessage?.content).toBe(
      "I found nothing of yours about this in your records, memories, tasks or reminders. If you have not recorded it yet, write \"note that…\" and I will keep it.",
    );
    expect(insertedAssistantMessage?.model).toBeNull();
    expect((insertedAssistantMessage?.citations as { evidence: string }).evidence).toBe("no_qualifying_evidence");
    expect(insertedAudit).toMatchObject({ after_state: { cited_source_ids: [], model: null, route: "no_evidence" } });
  });

  it("still asks the model when the conversation has history (B.0 follow-ups)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({
        user: { id: userId },
        citedSourceIds: [],
        matches: [],
        history: [
          { role: "assistant", content: "Você tem dois exames: sangue e raio-x." },
          { role: "user", content: "Quais exames estão pendentes?" },
        ],
      }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    const stub = provider();
    vi.mocked(getAIProvider).mockReturnValue(stub.value as unknown as ReturnType<typeof getAIProvider>);

    await expect(
      sendChatMessage(idleState, form({ question: "E o segundo?", conversationId })),
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(stub.answerFromKnowledge).toHaveBeenCalledTimes(1);
    expect(insertedAssistantMessage?.content).toBe("Resposta do modelo.");
  });
});

describe("Life Brain B.3: a dated question is retrieved inside its period (LB-B-007)", () => {
  function provider() {
    const answerFromKnowledge = vi.fn<(input: { sources: { id: string; occurredAt: string }[] }) => Promise<{
      answer: string; citedSourceIds: string[]; model: string; inputTokens: number; outputTokens: number;
    }>>(async () => ({ answer: "Em março você falou da viagem.", citedSourceIds: [], model: "gpt-5.6-terra", inputTokens: 10, outputTokens: 5 }));
    vi.mocked(getAIProvider).mockReturnValue({
      id: "openai",
      embedText: async () => ({ embedding: [0.1], model: "text-embedding-3-small", inputTokens: 1, outputTokens: 0 }),
      answerFromKnowledge,
    } as unknown as ReturnType<typeof getAIProvider>);
    return answerFromKnowledge;
  }

  function supabaseWith(matches: NonNullable<ChatStub["matches"]>) {
    const stub = stubSupabase({ user: { id: userId }, citedSourceIds: [], matches });
    vi.mocked(createClient).mockResolvedValue(stub as unknown as Awaited<ReturnType<typeof createClient>>);
    return stub;
  }

  const entry = (id: string, occurredAt: string, similarity = 0.8) => ({
    source_type: "entry" as const, source_id: id, content: `registro ${id}`, similarity, occurred_at: occurredAt,
  });

  it("sends a named month to the windowed retrieval, in the owner's days", async () => {
    const stub = supabaseWith([entry("e-march", "2026-03-10T12:00:00Z")]);
    provider();
    await expect(sendChatMessage(idleState, form({ question: "O que falei sobre a viagem em março?" }))).rejects.toThrow("NEXT_REDIRECT");

    expect(stub.rpc).toHaveBeenCalledTimes(1);
    const args = (stub.rpc.mock.calls as unknown as [string, Record<string, unknown>][])[0]![1];
    expect(args.p_match_count).toBe(8);
    expect(typeof args.p_since).toBe("string");
    expect(typeof args.p_until).toBe("string");
    // A March: thirty-one local days, whichever year the clock puts it in.
    const days = (new Date(args.p_until as string).getTime() - new Date(args.p_since as string).getTime()) / 86_400_000;
    expect(days).toBe(31);
  });

  it("keeps a question with no period on the two-argument retrieval", async () => {
    const stub = supabaseWith([entry("e1", "2026-03-10T12:00:00Z")]);
    provider();
    await expect(sendChatMessage(idleState, form({ question: "O que falei sobre a viagem?" }))).rejects.toThrow("NEXT_REDIRECT");
    const args = (stub.rpc.mock.calls as unknown as [string, Record<string, unknown>][])[0]![1];
    expect(Object.keys(args).sort()).toEqual(["p_match_count", "p_query_embedding"]);
  });

  it("asks for the whole bound and sends the newest first for 'a última vez'", async () => {
    const matches = Array.from({ length: 12 }, (_, index) =>
      entry(`e${index}`, `2026-${String(index + 1).padStart(2, "0")}-05T12:00:00Z`, 0.9 - index * 0.01));
    const stub = supabaseWith(matches);
    const answer = provider();
    await expect(sendChatMessage(idleState, form({ question: "Quando foi a última vez que fui ao dentista?" }))).rejects.toThrow("NEXT_REDIRECT");

    const args = (stub.rpc.mock.calls as unknown as [string, Record<string, unknown>][])[0]![1];
    expect(args.p_match_count).toBe(20);
    expect(args.p_since).toBeUndefined();
    const sent = answer.mock.calls[0]![0].sources.filter((source) => source.id.startsWith("entry:"));
    expect(sent).toHaveLength(8);
    expect(sent.map((source) => source.id)).toEqual(
      ["e11", "e10", "e9", "e8", "e7", "e6", "e5", "e4"].map((id) => `entry:${id}`),
    );
  });
});

describe("Life Brain B.4 / E.8: a highly sensitive source reaches the prompt like any other (ADR-178)", () => {
  const SECRET_ENTRY = "77777777-7777-4777-8777-777777777777";
  const PLAIN_ENTRY = "88888888-8888-4888-8888-888888888888";
  const HEALTH = "99999999-9999-4999-8999-999999999999";
  const matches = [
    { source_type: "entry" as const, source_id: SECRET_ENTRY, content: "Resultado da biópsia: benigno.", similarity: 0.9, occurred_at: "2026-11-01T10:00:00Z" },
    { source_type: "entry" as const, source_id: PLAIN_ENTRY, content: "Marquei o retorno para dezembro.", similarity: 0.8, occurred_at: "2026-11-02T10:00:00Z" },
  ];

  function provider() {
    const answerFromKnowledge = vi.fn<(input: { sources: { id: string; content: string }[] }) => Promise<{
      answer: string; citedSourceIds: string[]; model: string; inputTokens: number; outputTokens: number;
    }>>(async () => ({ answer: "Resposta.", citedSourceIds: [], model: "gpt-5.6-terra", inputTokens: 10, outputTokens: 5 }));
    return {
      answerFromKnowledge,
      value: { id: "openai", embedText: async () => ({ embedding: [0.1], model: "text-embedding-3-small", inputTokens: 1, outputTokens: 0 }), answerFromKnowledge },
    };
  }

  async function ask(question: string, extra: Partial<ChatStub> = {}) {
    vi.mocked(createClient).mockResolvedValue(
      stubSupabase({
        user: { id: userId },
        citedSourceIds: [],
        matches,
        levels: { [SECRET_ENTRY]: "highly_sensitive" },
        ...extra,
      }) as unknown as Awaited<ReturnType<typeof createClient>>,
    );
    const stub = provider();
    vi.mocked(getAIProvider).mockReturnValue(stub.value as unknown as ReturnType<typeof getAIProvider>);
    await expect(sendChatMessage(idleState, form({ question }))).rejects.toThrow("NEXT_REDIRECT");
    const sent = stub.answerFromKnowledge.mock.calls[0]?.[0].sources.map((source) => source.id) ?? [];
    return { sent, citations: insertedAssistantMessage?.citations as Record<string, unknown> };
  }

  // Life Brain E.8 (ADR-178): every level enters the prompt, with or without
  // an ask, so no answer is marked as having read sensitive content.
  it("admits it for an ordinary question, without marking the answer", async () => {
    const { sent, citations } = await ask("O que ficou pendente?");
    expect(sent).toEqual([`entry:${SECRET_ENTRY}`, `entry:${PLAIN_ENTRY}`]);
    expect(citations.readSensitive).toBeUndefined();
  });

  it("admits it when the owner asks for sensitive content in words", async () => {
    const { sent, citations } = await ask("O que ficou pendente? Pode incluir os sensíveis.");
    expect(sent).toEqual([`entry:${SECRET_ENTRY}`, `entry:${PLAIN_ENTRY}`]);
    expect(citations.readSensitive).toBeUndefined();
  });

  it("admits it when the question names the area the record is filed under", async () => {
    const { sent } = await ask("Como estão meus exames de saúde?", {
      areaLinks: [{ entry_id: SECRET_ENTRY, interpretation_id: `i-${SECRET_ENTRY}`, entity_id: HEALTH }],
      contexts: [{ id: HEALTH, kind: "health" }],
    });
    expect(sent).toContain(`entry:${SECRET_ENTRY}`);
  });

  it("admits it for a question about another area too", async () => {
    const { sent } = await ask("Quanto gastei com a viagem?", {
      areaLinks: [{ entry_id: SECRET_ENTRY, interpretation_id: `i-${SECRET_ENTRY}`, entity_id: HEALTH }],
      contexts: [{ id: HEALTH, kind: "health" }],
    });
    expect(sent).toEqual([`entry:${SECRET_ENTRY}`, `entry:${PLAIN_ENTRY}`]);
  });

  it("admits it whatever reading its area link came from", async () => {
    const { sent } = await ask("Como estão meus exames de saúde?", {
      areaLinks: [{ entry_id: SECRET_ENTRY, interpretation_id: "an-old-reading", entity_id: HEALTH }],
      contexts: [{ id: HEALTH, kind: "health" }],
    });
    expect(sent).toEqual([`entry:${SECRET_ENTRY}`, `entry:${PLAIN_ENTRY}`]);
  });
});

/**
 * ADR-199. The owner states that something happened in the household. The turn
 * proposes the record and stops: a fixed sentence, the proposal stored with the
 * message, no answering model, and no call to anything that writes to Casa.
 */
describe("ADR-199: a stated household record is proposed, never written", () => {
  async function tell(question: string, plan: Record<string, unknown>) {
    const supabase = stubSupabase({ user: { id: userId }, citedSourceIds: [] });
    const casaRpc = vi.fn(async (name: string) => {
      if (name === "brain_vocabulary") {
        return { data: { has_household: true, expense_categories: ["Alimentação", "Transporte"], income_categories: [], chores: ["Limpar Cooktop"] }, error: null };
      }
      if (name === "brain_write_vocabulary") {
        return { data: { has_household: true, me: "Fábio Kyrillos", people: ["Fábio Kyrillos", "Camila"] }, error: null };
      }
      return { data: null, error: { code: "unexpected" } };
    });
    (supabase as unknown as { schema: unknown }).schema = () => ({ rpc: casaRpc });
    vi.mocked(createClient).mockResolvedValue(supabase as unknown as Awaited<ReturnType<typeof createClient>>);

    const answerFromKnowledge = vi.fn();
    vi.mocked(getAIProvider).mockReturnValue({
      ...stubProvider([]),
      answerFromKnowledge,
      planHouseholdQuery: async () => ({
        plan: {
          domain: "none", kind: "expense", terms: [], categories: [], since: null, until: null, groupBy: "none",
          includeFuture: false, wantSchedule: false, chores: [], amount: null, description: "", date: null, doneBy: null,
          ...plan,
        },
        model: "gpt-5-mini", promptVersion: "p", strategyVersion: "s",
        providerRequestId: null, transportRequestId: null, inputTokens: 200, cachedInputTokens: 0, outputTokens: 30, reasoningTokens: 0,
      }),
    } as unknown as ReturnType<typeof getAIProvider>);

    await expect(sendChatMessage(idleState, form({ question }))).rejects.toThrow("NEXT_REDIRECT");
    return { message: insertedAssistantMessage, casaRpc, answerFromKnowledge };
  }

  it("proposes an expense: fixed sentence, stored proposal, no answering model, no write", async () => {
    const { message, casaRpc, answerFromKnowledge } = await tell("gastei 50 no mercado", {
      domain: "record_expense", amount: 50, description: "Mercado", categories: ["Alimentação"],
    });

    expect(String(message?.content).replace(/ /g, " ")).toMatch(/^Entendi uma despesa para lançar na Casa: \*\*Mercado\*\*, \*\*R\$ 50,00\*\*, em \d{2}\/\d{2}\/\d{4}, na categoria Alimentação\. Nada foi gravado: confirme abaixo\.$/);
    expect(message?.model).toBeNull();
    expect(message).not.toHaveProperty("input_tokens");

    const citations = message?.citations as { sources: unknown[]; householdProposal?: Record<string, unknown>; readHousehold?: boolean };
    expect(citations.sources).toEqual([]);
    expect(citations.readHousehold).toBeUndefined();
    expect(citations.householdProposal).toMatchObject({ kind: "expense", description: "Mercado", amount: 50, category: "Alimentação" });
    expect(citations.householdProposal?.id).toMatch(/^[0-9a-f-]{36}$/);

    // The planner was paid for and recorded; the answering model never ran.
    expect(answerFromKnowledge).not.toHaveBeenCalled();
    expect(vi.mocked(recordAIUsage).mock.calls.map((call) => (call[1] as { operation: string }).operation)).not.toContain("chat");
    expect(vi.mocked(recordAIUsage).mock.calls.map((call) => (call[1] as { operation: string }).operation)).toContain("background");

    // Nothing that writes was called: the two vocabularies and nothing else.
    expect(casaRpc.mock.calls.map((call) => call[0]).sort()).toEqual(["brain_vocabulary", "brain_write_vocabulary"]);

    expect(insertedAudit).toMatchObject({
      action_type: "chat_answered",
      after_state: { route: "household_proposal", proposal_kind: "expense", model: null },
    });
  });

  it("proposes a chore done by someone the household records", async () => {
    const { message } = await tell("Camila limpou o cooktop", { domain: "record_chore", chores: [0], doneBy: 0 });
    expect(message?.content).toMatch(/^Entendi que \*\*Limpar Cooktop\*\* foi feita por \*\*Camila\*\* em /);
    expect((message?.citations as { householdProposal?: unknown }).householdProposal).toMatchObject({ kind: "chore_done", title: "Limpar Cooktop", by: "Camila" });
  });

  it("is no proposal when the plan cannot be bounded: the turn answers as any other", async () => {
    const { message } = await tell("gastei no mercado", { domain: "record_expense", amount: null, description: "Mercado", categories: ["Alimentação"] });
    expect((message?.citations as { householdProposal?: unknown }).householdProposal).toBeUndefined();
    expect(message?.content).not.toMatch(/^Entendi/);
  });
});
