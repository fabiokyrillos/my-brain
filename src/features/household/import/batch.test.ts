import { describe, expect, it } from "vitest";

import {
  buildImportProposal,
  importAnswer,
  importBatchProposalSchema,
  importWriteRequest,
  parseImportPreview,
  parseImportSelection,
  selectionTotals,
  type ImportBatchProposal,
} from "./batch";
import type { ImportLine } from "./template";

/**
 * Task 1.1 (ADR-209). A batch proposal is the file's lines, checked, joined to
 * what the database said about each (category, duplicate) and the figures it
 * computed. These hold that no figure comes from anywhere else, and that what
 * the owner's click may change is bounded by what the database offered.
 * Every row below is invented.
 */
const id = "22222222-2222-4222-8222-222222222222";
const sha256 = "a".repeat(64);

const line = (i: number, extra: Partial<ImportLine> = {}): ImportLine => ({
  i, date: "2026-12-01", description: `Linha ${i}`, amount: 10, category: null,
  type: "Despesa", origin: null, account: null, provider: null, ...extra,
});

const preview = {
  lines: [
    { i: 2, amount: 8, category: null, basis: null, suggestion: null, duplicate: { date: "2026-12-01", description: "Café", amount: 8 } },
    { i: 3, amount: 15.5, category: "Transporte", basis: "word", suggestion: null, duplicate: null },
    { i: 4, amount: 30, category: null, basis: "unknown_file", suggestion: "Casa", duplicate: null },
    { i: 5, amount: 60, category: "Alimentação", basis: "file", suggestion: null, duplicate: null },
  ],
  summary: {
    lines: 4, count: 2, total: 75.5, duplicates: { count: 1, total: 8 }, uncategorized: 1,
    by_category: [{ category: "Alimentação", count: 1, total: 60 }, { category: "Transporte", count: 1, total: 15.5 }],
  },
  already: null,
  vocabulary: { categories: ["Alimentação", "Casa", "Transporte"], origins: ["Conta da Casa", "Conta de Viagens"], accounts: [] },
};

const lines = [
  line(2, { description: "Café", amount: 8 }),
  line(3, { description: "Uber", amount: 15.5 }),
  line(4, { description: "Loja Nova", amount: 30, category: "Inventada", origin: "Cartão Novo" }),
  line(5, { description: "Mercado", amount: 60, category: "alimentacao" }),
];

function proposal(): ImportBatchProposal {
  const parsed = parseImportPreview(preview);
  if (!parsed) throw new Error("preview did not parse");
  const built = buildImportProposal({
    id, file: { name: "dezembro.csv", sha256, kind: "expense" }, lines, rejected: [{ row: 9, reason: "not_positive" }], preview: parsed,
  });
  if (!built) throw new Error("proposal not built");
  return built;
}

describe("the preview answer", () => {
  it("parses what the database returns", () => {
    expect(parseImportPreview(preview)).not.toBeNull();
  });

  it("refuses anything else", () => {
    expect(parseImportPreview(null)).toBeNull();
    expect(parseImportPreview({ ...preview, summary: { ...preview.summary, total: "75.5" } })).toBeNull();
    expect(parseImportPreview({ ...preview, lines: [{ ...preview.lines[0], basis: "model" }] })).toBeNull();
  });
});

describe("buildImportProposal", () => {
  it("joins each line to what the database said about it", () => {
    const built = proposal();
    expect(importBatchProposalSchema.safeParse(built).success).toBe(true);
    expect(built.lines.map((l) => [l.i, l.category, l.basis, l.suggestion, l.fileCategory, l.duplicate !== null])).toEqual([
      [2, null, null, null, null, true],
      [3, "Transporte", "word", null, null, false],
      [4, null, "unknown_file", "Casa", "Inventada", false],
      [5, "Alimentação", "file", null, "alimentacao", false],
    ]);
    expect(built.summary).toEqual(preview.summary);
    expect(built.rejected).toEqual([{ row: 9, reason: "not_positive" }]);
    expect(built.rejectedCount).toBe(1);
  });

  it("is not built when the database's lines are not the file's lines", () => {
    const parsed = parseImportPreview({ ...preview, lines: preview.lines.slice(1) })!;
    expect(buildImportProposal({ id, file: { name: "x.csv", sha256, kind: "expense" }, lines, rejected: [], preview: parsed })).toBeNull();
  });

  it("is not built when an amount disagrees", () => {
    const parsed = parseImportPreview({ ...preview, lines: [{ ...preview.lines[0]!, amount: 9 }, ...preview.lines.slice(1)] })!;
    expect(buildImportProposal({ id, file: { name: "x.csv", sha256, kind: "expense" }, lines, rejected: [], preview: parsed })).toBeNull();
  });

  it("keeps at most 200 rejected rows, and counts all of them", () => {
    const rejected = Array.from({ length: 250 }, (_, index) => ({ row: index + 10, reason: "date" as const }));
    const built = buildImportProposal({ id, file: { name: "x.csv", sha256, kind: "expense" }, lines, rejected, preview: parseImportPreview(preview)! });
    expect(built?.rejected).toHaveLength(200);
    expect(built?.rejectedCount).toBe(250);
  });
});

describe("importAnswer", () => {
  it("says the database's figures in pt-BR, and that nothing was written", () => {
    const text = importAnswer(proposal(), "pt-BR").replace(/ /g, " ");
    expect(text).toContain("dezembro.csv");
    expect(text).toContain("4 linhas");
    expect(text).toContain("**2** prontas para lançar, somando **R$ 75,50**");
    expect(text).toContain("1 já existe na Casa");
    expect(text).toContain("1 espera uma categoria");
    expect(text).toContain("1 linha do arquivo não pôde ser lida");
    expect(text).toContain("Nada foi gravado");
  });

  it("and in en", () => {
    const text = importAnswer(proposal(), "en");
    expect(text).toContain("**2** ready to record, totalling **R$75.50**");
    expect(text).toContain("Nothing was saved");
  });

  it("says when the same file was already imported", () => {
    const built = { ...proposal(), already: { at: "2026-12-05T13:00:00+00:00" } };
    expect(importAnswer(built, "pt-BR")).toContain("Este mesmo arquivo já foi lançado em 05/12/2026");
  });
});

describe("parseImportSelection", () => {
  it("reads the lines ticked, the categories chosen and the default origin", () => {
    const form = new FormData();
    form.set("include", "3,4,2");
    form.set("category-4", "Casa");
    form.set("defaultOrigin", "Conta da Casa");
    expect(parseImportSelection(form)).toEqual({ include: [2, 3, 4], categories: { 4: "Casa" }, origin: "Conta da Casa", account: null });
  });

  it("refuses a selection that is not numbers", () => {
    const form = new FormData();
    form.set("include", "2;drop table");
    expect(parseImportSelection(form)).toBeNull();
  });
});

describe("importWriteRequest", () => {
  const today = "2026-12-10";

  it("writes the ticked lines, a ticked duplicate forced, under the chosen category and origin", () => {
    const result = importWriteRequest(proposal(), { include: [2, 3, 4], categories: { 2: "Alimentação", 4: "Casa" }, origin: "Conta da Casa", account: null }, today);
    expect(result).toEqual({
      ok: true,
      request: {
        kind: "import_batch",
        today,
        file: { name: "dezembro.csv", sha256, kind: "expense" },
        default_origin: "Conta da Casa",
        lines: [
          { i: 2, date: "2026-12-01", description: "Café", amount: 8, category: "Alimentação", type: "Despesa", force: true },
          { i: 3, date: "2026-12-01", description: "Uber", amount: 15.5, category: "Transporte", type: "Despesa" },
          { i: 4, date: "2026-12-01", description: "Loja Nova", amount: 30, category: "Casa", type: "Despesa", origin: "Cartão Novo" },
        ],
      },
    });
  });

  describe("two identical lines in the file and one equal row in Casa (owner's report, 2026-12-11)", () => {
    // The preview reserved the row for line 2; line 3 is new.
    const feira = { date: "2026-12-08", description: "Feira Livre", amount: 25 };
    const twins = (): ImportBatchProposal => ({
      ...proposal(),
      lines: [
        { i: 2, ...feira, fileCategory: null, category: "Alimentação", basis: "exact", suggestion: null,
          type: "Despesa", origin: null, account: null, provider: null, duplicate: { ...feira } },
        { i: 3, ...feira, fileCategory: null, category: "Alimentação", basis: "exact", suggestion: null,
          type: "Despesa", origin: null, account: null, provider: null, duplicate: null },
      ],
    });
    const linesOf = (include: number[]) => {
      const result = importWriteRequest(twins(), { include, categories: {}, origin: null, account: null }, today);
      return result.ok ? result.request.lines : null;
    };

    it("only the second ticked: the first is sent to reserve the row, and is not written", () => {
      expect(linesOf([3])).toEqual([
        { i: 2, ...feira, skip: true },
        { i: 3, ...feira, category: "Alimentação", type: "Despesa" },
      ]);
    });

    it("both ticked: the first forced, the second as it is", () => {
      expect(linesOf([2, 3])).toEqual([
        { i: 2, ...feira, category: "Alimentação", type: "Despesa", force: true },
        { i: 3, ...feira, category: "Alimentação", type: "Despesa" },
      ]);
    });

    it("only the first ticked: the second, new and unticked, is not sent", () => {
      expect(linesOf([2])).toEqual([{ i: 2, ...feira, category: "Alimentação", type: "Despesa", force: true }]);
    });

    it("nothing ticked is still nothing to write", () => {
      expect(linesOf([])).toBeNull();
    });
  });

  it("refuses a ticked line with no category", () => {
    expect(importWriteRequest(proposal(), { include: [4], categories: {}, origin: null, account: null }, today)).toEqual({ ok: false });
  });

  it("refuses a category, an origin or a line the proposal did not offer", () => {
    expect(importWriteRequest(proposal(), { include: [3], categories: { 3: "Segredo" }, origin: null, account: null }, today)).toEqual({ ok: false });
    expect(importWriteRequest(proposal(), { include: [3], categories: {}, origin: "Cofre", account: null }, today)).toEqual({ ok: false });
    expect(importWriteRequest(proposal(), { include: [3, 99], categories: {}, origin: null, account: null }, today)).toEqual({ ok: false });
    expect(importWriteRequest(proposal(), { include: [], categories: {}, origin: null, account: null }, today)).toEqual({ ok: false });
  });
});

describe("selectionTotals", () => {
  it("counts and sums in cents what is ticked and has a category", () => {
    expect(selectionTotals(proposal(), [2, 3, 4, 5], { 4: "Casa" })).toEqual({
      count: 3,
      total: 105.5,
      uncategorized: 1,
      byCategory: [{ category: "Alimentação", count: 1, total: 60 }, { category: "Casa", count: 1, total: 30 }, { category: "Transporte", count: 1, total: 15.5 }],
    });
  });

  it("matches the database's summary for the default selection", () => {
    const built = proposal();
    const defaults = built.lines.filter((l) => l.duplicate === null).map((l) => l.i);
    const totals = selectionTotals(built, defaults, {});
    expect(totals.count).toBe(built.summary.count);
    expect(totals.total).toBe(built.summary.total);
    expect(totals.uncategorized).toBe(built.summary.uncategorized);
  });
});
