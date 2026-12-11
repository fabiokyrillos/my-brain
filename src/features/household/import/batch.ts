import { z } from "zod";

import type { Locale } from "@/lib/preferences";

import { MAX_IMPORT_LINES, type ImportFileKind, type ImportLine, type RejectedLine } from "./template";

/**
 * A batch of household records read from a CSV file, waiting for the owner's
 * decision (task 1.1, ADR-209). The batch counterpart of a household proposal
 * (ADR-199): stored with the assistant message that offers it, read back from
 * there on the server when he decides, and written by `casa.brain_apply_write`
 * under its own id, at most once, undone whole by `casa.brain_undo_write`.
 *
 * ## Where each figure comes from
 *
 * The lines come from the file, checked by `template.ts`. The category of
 * each line, whether it repeats a row Casa already has, and every figure in
 * `summary` come from `casa.brain_import_preview`. No model reads the file or
 * computes anything. The only arithmetic here is `selectionTotals`, which
 * adds the cents of the lines the owner ticks, so the card can show what a
 * changed selection would write; it is checked against the database's own
 * summary for the default selection.
 *
 * ## What the owner's click may change
 *
 * Which lines are written, the category of a line (one of the household's
 * categories the preview listed), and the default origin or account (one the
 * preview listed). Nothing else: the date, description and amount of a line
 * are the file's, read from the stored proposal, never from the form.
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const label = (max: number) => z.string().min(1).max(max);
const money = z.number().min(0).max(1_000_000_000);
const MAX_REJECTED_KEPT = 200;

const basisSchema = z.enum(["file", "exact", "merchant", "word", "unknown_file"]).nullable();
const duplicateSchema = z.object({ date: day, description: z.string().max(2000), amount: z.number() }).strict().nullable();

const summarySchema = z
  .object({
    lines: z.number().int().min(0),
    count: z.number().int().min(0),
    total: money,
    duplicates: z.object({ count: z.number().int().min(0), total: money }).strict(),
    uncategorized: z.number().int().min(0),
    by_category: z.array(z.object({ category: label(120), count: z.number().int().min(1), total: money }).strict()),
  })
  .strict();

const vocabularySchema = z
  .object({
    categories: z.array(label(120)).max(80),
    origins: z.array(z.string().max(60)).max(20),
    accounts: z.array(z.string().max(120)).max(20),
  })
  .strict();

const previewSchema = z
  .object({
    lines: z
      .array(
        z
          .object({
            i: z.number().int().min(1),
            amount: z.number().positive(),
            category: label(120).nullable(),
            basis: basisSchema,
            suggestion: label(120).nullable(),
            duplicate: duplicateSchema,
          })
          .strict(),
      )
      .min(1)
      .max(MAX_IMPORT_LINES),
    summary: summarySchema,
    already: z.object({ at: z.string().min(1).max(64) }).strict().nullable(),
    vocabulary: vocabularySchema,
  })
  .strict();

export type ImportPreview = z.infer<typeof previewSchema>;

/** The database's answer, or null when it is not the shape the contract names. */
export function parseImportPreview(data: unknown): ImportPreview | null {
  const parsed = previewSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

const batchLineSchema = z
  .object({
    /** The row's number in the file, so the owner can find it there. */
    i: z.number().int().min(2).max(MAX_IMPORT_LINES + 1),
    date: day,
    description: label(200),
    amount: z.number().positive().max(1_000_000),
    /** What the file's category cell said, as written. */
    fileCategory: label(120).nullable(),
    /** The household's category for the line, as the database resolved it. */
    category: label(120).nullable(),
    basis: basisSchema,
    suggestion: label(120).nullable(),
    type: z.enum(["Despesa", "Aporte"]).nullable(),
    origin: label(60).nullable(),
    account: label(120).nullable(),
    provider: label(120).nullable(),
    /** The row Casa already has that this line repeats. */
    duplicate: duplicateSchema,
  })
  .strict();

export type ImportBatchLine = z.infer<typeof batchLineSchema>;

export const importBatchProposalSchema = z
  .object({
    id: z.uuid(),
    kind: z.literal("import_batch"),
    file: z
      .object({ name: label(200), sha256: z.string().regex(/^[0-9a-f]{64}$/), kind: z.enum(["expense", "income"]) })
      .strict(),
    lines: z.array(batchLineSchema).min(1).max(MAX_IMPORT_LINES),
    rejected: z
      .array(
        z
          .object({
            row: z.number().int().min(2),
            reason: z.enum(["date", "date_range", "amount", "not_positive", "description", "type", "too_long"]),
          })
          .strict(),
      )
      .max(MAX_REJECTED_KEPT),
    rejectedCount: z.number().int().min(0).max(MAX_IMPORT_LINES),
    summary: summarySchema,
    vocabulary: vocabularySchema,
    already: z.object({ at: z.string().min(1).max(64) }).strict().nullable(),
  })
  .strict();

export type ImportBatchProposal = z.infer<typeof importBatchProposalSchema>;

/** Pure: the file's lines joined to the database's answer, or null if the two disagree. */
export function buildImportProposal(input: {
  id: string;
  file: { name: string; sha256: string; kind: ImportFileKind };
  lines: readonly ImportLine[];
  rejected: readonly RejectedLine[];
  preview: ImportPreview;
}): ImportBatchProposal | null {
  const byI = new Map(input.preview.lines.map((line) => [line.i, line]));
  if (byI.size !== input.lines.length || input.preview.lines.length !== input.lines.length) return null;

  const lines: ImportBatchLine[] = [];
  for (const line of input.lines) {
    const answer = byI.get(line.i);
    if (!answer || Math.round(answer.amount * 100) !== Math.round(line.amount * 100)) return null;
    lines.push({
      i: line.i,
      date: line.date,
      description: line.description,
      amount: line.amount,
      fileCategory: line.category,
      category: answer.category,
      basis: answer.basis,
      suggestion: answer.suggestion,
      type: input.file.kind === "expense" ? line.type : null,
      origin: input.file.kind === "expense" ? line.origin : null,
      account: input.file.kind === "income" ? line.account : null,
      provider: input.file.kind === "income" ? line.provider : null,
      duplicate: answer.duplicate,
    });
  }

  const proposal: ImportBatchProposal = {
    id: input.id,
    kind: "import_batch",
    file: { ...input.file, name: input.file.name.slice(0, 200) },
    lines,
    rejected: input.rejected.slice(0, MAX_REJECTED_KEPT).map((r) => ({ row: r.row, reason: r.reason })),
    rejectedCount: input.rejected.length,
    summary: input.preview.summary,
    vocabulary: input.preview.vocabulary,
    already: input.preview.already,
  };
  return importBatchProposalSchema.safeParse(proposal).success ? proposal : null;
}

export function formatImportMoney(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(amount);
}

function formatImportDay(instant: string, locale: Locale): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return instant;
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(date);
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export const importAnswerCopy = {
  "pt-BR": {
    answer: (p: {
      file: string; kind: ImportFileKind; lines: number; count: number; total: string;
      duplicates: number; uncategorized: number; rejected: number; already: string | null;
    }) =>
      [
        `Li **${p.file}**: ${p.lines} ${plural(p.lines, "linha", "linhas")} de ${p.kind === "expense" ? "despesas" : "recebimentos"}.`,
        `**${p.count}** ${plural(p.count, "pronta", "prontas")} para lançar, somando **${p.total}**.`,
        p.duplicates > 0 ? `${p.duplicates} ${plural(p.duplicates, "já existe na Casa e ficou", "já existem na Casa e ficaram")} de fora.` : "",
        p.uncategorized > 0 ? `${p.uncategorized} ${plural(p.uncategorized, "espera uma categoria", "esperam uma categoria")}.` : "",
        p.rejected > 0 ? `${p.rejected} ${plural(p.rejected, "linha do arquivo não pôde ser lida", "linhas do arquivo não puderam ser lidas")}.` : "",
        p.already ? `Este mesmo arquivo já foi lançado em ${p.already}.` : "",
        "Nada foi gravado: revise e confirme abaixo.",
      ].filter(Boolean).join(" "),
  },
  en: {
    answer: (p: {
      file: string; kind: ImportFileKind; lines: number; count: number; total: string;
      duplicates: number; uncategorized: number; rejected: number; already: string | null;
    }) =>
      [
        `I read **${p.file}**: ${p.lines} ${p.kind === "expense" ? "expense" : "income"} ${plural(p.lines, "line", "lines")}.`,
        `**${p.count}** ready to record, totalling **${p.total}**.`,
        p.duplicates > 0 ? `${p.duplicates} already ${plural(p.duplicates, "exists", "exist")} in Household and ${plural(p.duplicates, "was", "were")} left out.` : "",
        p.uncategorized > 0 ? `${p.uncategorized} ${plural(p.uncategorized, "needs", "need")} a category.` : "",
        p.rejected > 0 ? `${p.rejected} ${plural(p.rejected, "line of the file", "lines of the file")} could not be read.` : "",
        p.already ? `This same file was already imported on ${p.already}.` : "",
        "Nothing was saved: review and confirm below.",
      ].filter(Boolean).join(" "),
  },
} as const;

/** The turn's answer: a fixed sentence holding the database's figures, never model prose. */
export function importAnswer(proposal: ImportBatchProposal, locale: Locale): string {
  return importAnswerCopy[locale].answer({
    file: proposal.file.name,
    kind: proposal.file.kind,
    lines: proposal.summary.lines,
    count: proposal.summary.count,
    total: formatImportMoney(proposal.summary.total, locale),
    duplicates: proposal.summary.duplicates.count,
    uncategorized: proposal.summary.uncategorized,
    rejected: proposal.rejectedCount,
    already: proposal.already ? formatImportDay(proposal.already.at, locale) : null,
  });
}

export type ImportSelection = {
  readonly include: readonly number[];
  readonly categories: Readonly<Record<number, string>>;
  readonly origin: string | null;
  readonly account: string | null;
};

const selectionSchema = z.object({
  include: z.string().max(40_000).regex(/^\d{1,5}(,\d{1,5})*$/),
  origin: z.string().max(60).nullable(),
  account: z.string().max(120).nullable(),
});

const text = (value: FormDataEntryValue | null) => (typeof value === "string" && value.length > 0 ? value : null);

/** The form's selection, bounded; null when it is not one. */
export function parseImportSelection(formData: FormData): ImportSelection | null {
  const parsed = selectionSchema.safeParse({
    include: formData.get("include"),
    origin: text(formData.get("defaultOrigin")),
    account: text(formData.get("defaultAccount")),
  });
  if (!parsed.success) return null;
  const include = [...new Set(parsed.data.include.split(",").map(Number))].sort((a, b) => a - b);
  if (include.length > MAX_IMPORT_LINES) return null;

  const categories: Record<number, string> = {};
  for (const [key, value] of formData.entries()) {
    const match = /^category-(\d{1,5})$/.exec(key);
    if (!match || typeof value !== "string" || value.length === 0) continue;
    if (value.length > 120) return null;
    categories[Number(match[1])] = value;
  }
  return { include, categories, origin: parsed.data.origin, account: parsed.data.account };
}

/**
 * The request `casa.brain_apply_write` takes for the owner's selection, or not
 * ok when the selection asks for something the proposal did not offer. The
 * database checks every line once more under RLS.
 *
 * The database matches repeated lines in file order, one existing row per
 * line, as the preview did. A repeated line the owner left unticked is still
 * sent, marked `skip`, with only what matching needs: it reserves the row the
 * preview gave it and is never written. Otherwise an identical later line he
 * ticked would take that row and be skipped instead (owner's report,
 * 2026-12-11). A new line left unticked reserved nothing and is not sent.
 */
export function importWriteRequest(
  proposal: ImportBatchProposal,
  selection: ImportSelection,
  today: string,
): { ok: true; request: Record<string, unknown> } | { ok: false } {
  if (selection.include.length === 0) return { ok: false };
  const categories = new Set(proposal.vocabulary.categories);
  if (selection.origin !== null && !proposal.vocabulary.origins.includes(selection.origin)) return { ok: false };
  if (selection.account !== null && !proposal.vocabulary.accounts.includes(selection.account)) return { ok: false };

  const known = new Set(proposal.lines.map((line) => line.i));
  if (selection.include.some((i) => !known.has(i))) return { ok: false };
  const ticked = new Set(selection.include);

  const lines: Record<string, unknown>[] = [];
  for (const line of [...proposal.lines].sort((a, b) => a.i - b.i)) {
    const i = line.i;
    if (!ticked.has(i)) {
      if (line.duplicate) {
        lines.push({ i, date: line.date, description: line.description, amount: line.amount, skip: true });
      }
      continue;
    }
    const chosen = selection.categories[i];
    if (chosen !== undefined && !categories.has(chosen)) return { ok: false };
    const category = chosen ?? line.category;
    if (!category) return { ok: false };
    lines.push({
      i: line.i,
      date: line.date,
      description: line.description,
      amount: line.amount,
      category,
      ...(line.type ? { type: line.type } : {}),
      ...(line.origin ? { origin: line.origin } : {}),
      ...(line.account ? { account: line.account } : {}),
      ...(line.provider ? { provider: line.provider } : {}),
      ...(line.duplicate ? { force: true } : {}),
    });
  }
  return {
    ok: true,
    request: {
      kind: "import_batch",
      today,
      file: proposal.file,
      ...(selection.origin ? { default_origin: selection.origin } : {}),
      ...(selection.account ? { default_account: selection.account } : {}),
      lines,
    },
  };
}

export type SelectionTotals = {
  readonly count: number;
  readonly total: number;
  readonly uncategorized: number;
  readonly byCategory: readonly { category: string; count: number; total: number }[];
};

/**
 * Pure: what the ticked lines would write. Integer cents, so a sum of
 * thousands of lines is exact; ordered as the database orders its summary.
 */
export function selectionTotals(
  proposal: ImportBatchProposal,
  include: readonly number[],
  categories: Readonly<Record<number, string>>,
): SelectionTotals {
  const ticked = new Set(include);
  const groups = new Map<string, { count: number; cents: number }>();
  let count = 0;
  let cents = 0;
  let uncategorized = 0;
  for (const line of proposal.lines) {
    if (!ticked.has(line.i)) continue;
    const category = categories[line.i] ?? line.category;
    if (!category) {
      uncategorized += 1;
      continue;
    }
    const lineCents = Math.round(line.amount * 100);
    count += 1;
    cents += lineCents;
    const group = groups.get(category) ?? { count: 0, cents: 0 };
    groups.set(category, { count: group.count + 1, cents: group.cents + lineCents });
  }
  const byCategory = [...groups.entries()]
    .map(([category, group]) => ({ category, count: group.count, cents: group.cents }))
    .sort((a, b) => b.cents - a.cents || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0))
    .map(({ category, count: n, cents: c }) => ({ category, count: n, total: c / 100 }));
  return { count, total: cents / 100, uncategorized, byCategory };
}
