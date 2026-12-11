// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { recordHouseholdImportTurn } from "@/features/chat/chat-turn";
import { importHouseholdCsv } from "./import-action";

/**
 * Task 1.1 (ADR-209). A CSV file sent to Conversar becomes a batch proposal
 * and nothing else: the action reads it, asks the database what each line
 * would be, records the turn and goes to it. It never writes a household
 * record. Every file below is invented.
 */
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: vi.fn() }));
vi.mock("@/features/profile/owner-timezone", () => ({ getOwnerTimeZone: vi.fn(async () => "America/Recife") }));
vi.mock("@/features/chat/chat-turn", () => ({ recordHouseholdImportTurn: vi.fn() }));

const conversationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const csv = [
  "Data;Descrição;Categoria;Origem;Valor;Tipo",
  "01/12/2026;Café;;Conta da Casa;8,00;Despesa",
  "02/12/2026;Uber;Transporte;;15,50;Despesa",
  "03/12/2026;Estorno;Casa;;-20,00;Despesa",
].join("\n");

const preview = {
  lines: [
    { i: 2, amount: 8, category: "Alimentação", basis: "exact", suggestion: null, duplicate: null },
    { i: 3, amount: 15.5, category: "Transporte", basis: "file", suggestion: null, duplicate: null },
  ],
  summary: {
    lines: 2, count: 2, total: 23.5, duplicates: { count: 0, total: 0 }, uncategorized: 0,
    by_category: [{ category: "Transporte", count: 1, total: 15.5 }, { category: "Alimentação", count: 1, total: 8 }],
  },
  already: null,
  vocabulary: { categories: ["Alimentação", "Transporte"], origins: ["Conta da Casa"], accounts: [] },
};

function session(rpcAnswer: { data: unknown; error: { code?: string } | null } = { data: preview, error: null }) {
  const rpc = vi.fn(async (_name: string, _args?: Record<string, unknown>) => {
    void _name;
    void _args;
    return rpcAnswer;
  });
  const schema = vi.fn(() => ({ rpc }));
  const from = vi.fn();
  vi.mocked(requireUser).mockResolvedValue({ supabase: { schema, from }, user: { id: "user-1" } } as never);
  return { rpc, schema, from };
}

function form(file: File | string | null, extra: Record<string, string> = {}) {
  const data = new FormData();
  data.set("locale", "pt-BR");
  if (file !== null) data.set("file", file);
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
}

const csvFile = (text: string, name = "dezembro.csv") => new File([text], name, { type: "text/csv" });

beforeEach(() => {
  vi.mocked(recordHouseholdImportTurn).mockReset();
  vi.mocked(redirect).mockClear();
  vi.mocked(recordHouseholdImportTurn).mockResolvedValue({ ok: true, conversationId });
  vi.useFakeTimers({ now: new Date("2026-12-10T15:00:00Z") });
});

describe("importHouseholdCsv", () => {
  it("asks the database about the lines it could read, records the turn, and goes to it", async () => {
    const { rpc, schema, from } = session();
    await expect(importHouseholdCsv({ status: "idle" }, form(csvFile(csv), { conversationId }))).rejects.toThrow(
      `NEXT_REDIRECT /pt-BR/app/chat/${conversationId}`,
    );

    expect(schema).toHaveBeenCalledWith("casa");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("brain_import_preview", {
      p_request: {
        kind: "expense",
        today: "2026-12-10",
        sha256: createHash("sha256").update(csv).digest("hex"),
        lines: [
          { i: 2, date: "2026-12-01", description: "Café", amount: 8, category: "" },
          { i: 3, date: "2026-12-02", description: "Uber", amount: 15.5, category: "Transporte" },
        ],
      },
    });
    // Nothing of the household is touched here: no table, no write function.
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith("brain_apply_write", expect.anything());

    const recorded = vi.mocked(recordHouseholdImportTurn).mock.calls[0]![1];
    expect(recorded.conversationId).toBe(conversationId);
    expect(recorded.fileName).toBe("dezembro.csv");
    expect(recorded.proposal.kind).toBe("import_batch");
    expect(recorded.proposal.summary).toEqual(preview.summary);
    expect(recorded.proposal.rejected).toEqual([{ row: 4, reason: "not_positive" }]);
    expect(recorded.proposal.lines.map((line) => [line.i, line.category, line.origin])).toEqual([
      [2, "Alimentação", "Conta da Casa"],
      [3, "Transporte", null],
    ]);
    expect(recorded.answer.replace(/ /g, " ")).toContain("**2** prontas para lançar, somando **R$ 23,50**");
    expect(redirect).toHaveBeenCalledWith(`/pt-BR/app/chat/${conversationId}`);
  });

  it("starts a conversation when none is named", async () => {
    session();
    await expect(importHouseholdCsv({ status: "idle" }, form(csvFile(csv)))).rejects.toThrow("NEXT_REDIRECT");
    expect(vi.mocked(recordHouseholdImportTurn).mock.calls[0]![1].conversationId).toBeUndefined();
  });

  it("refuses what is not a CSV file before reading it", async () => {
    for (const file of [null, "texto", csvFile(csv, "fatura.pdf"), csvFile(""), csvFile("x".repeat(1_000_001))]) {
      const { rpc } = session();
      expect(await importHouseholdCsv({ status: "idle" }, form(file))).toEqual({ status: "error", reason: "file" });
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it("says what is wrong with a file it cannot read, and asks nothing of the database", async () => {
    const cases: [string, string][] = [
      ["date,title,amount\n2026-12-01,Padaria,12.50", "header"],
      ["Data,Descrição,Categoria,Origem,Valor,Tipo", "empty"],
      ["Data,Descrição,Categoria,Origem,Valor,Tipo\n01/12/2026,Estorno,Casa,,-5,Despesa", "no_lines"],
    ];
    for (const [text, reason] of cases) {
      const { rpc } = session();
      expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(text)))).toEqual({ status: "error", reason });
      expect(rpc).not.toHaveBeenCalled();
    }
    expect(recordHouseholdImportTurn).not.toHaveBeenCalled();
  });

  it("records nothing when the database cannot answer, or answers outside the contract", async () => {
    session({ data: null, error: { code: "42501" } });
    expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(csv)))).toEqual({ status: "error", reason: "no_household" });
    session({ data: null, error: { code: "22023" } });
    expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(csv)))).toEqual({ status: "error", reason: "failed" });
    session({ data: { ...preview, summary: { ...preview.summary, total: "23.50" } }, error: null });
    expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(csv)))).toEqual({ status: "error", reason: "failed" });
    expect(recordHouseholdImportTurn).not.toHaveBeenCalled();
  });

  it("says so when the turn could not be recorded", async () => {
    session();
    vi.mocked(recordHouseholdImportTurn).mockResolvedValue({ ok: false });
    expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(csv)))).toEqual({ status: "error", reason: "failed" });
    expect(redirect).not.toHaveBeenCalledWith(expect.stringContaining("/app/chat/"));
  });

  it("refuses a conversation id that is not one", async () => {
    const { rpc } = session();
    expect(await importHouseholdCsv({ status: "idle" }, form(csvFile(csv), { conversationId: "../x" }))).toEqual({ status: "error", reason: "failed" });
    expect(rpc).not.toHaveBeenCalled();
  });
});
