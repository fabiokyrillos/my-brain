/**
 * Household answers (ADR-195) — figures from the owner's Casa records, for a
 * question about money or house chores.
 *
 * ## The path
 *
 * 1. Two free gates (`household-intent.ts`). Most questions stop here.
 * 2. `casa.brain_vocabulary()` — the owner's real categories and chore titles,
 *    read under their own session. No household, or a database that does not
 *    have the `casa` schema, ends the path with nothing.
 * 3. One call to the background model, which returns a **query plan** and
 *    nothing else. Its cost is recorded before the plan is used.
 * 4. `normalizeHouseholdPlan` bounds the plan; `casa.brain_query_finances` or
 *    `casa.brain_query_chores` runs it. Those are fixed statements under the
 *    caller's RLS — no SQL is written by a model anywhere.
 * 5. The result is validated and written out as plain lines. **Every figure in
 *    those lines was computed by the database**; this module only prints them.
 *
 * ## It fails open, on purpose
 *
 * Any fault on this path — the schema missing, a refused request, a plan that
 * does not parse — returns `null`, and the chat answers as it did before this
 * slice. A household lookup that failed must never take the conversation down
 * with it. What it must also never do is half-answer: a result that does not
 * validate is dropped whole, not partly printed.
 *
 * ## What it never does
 *
 * It writes nothing in Casa, and it keeps nothing: the figures travel in the
 * prompt of this one turn and are not stored with the message.
 */

import { z } from "zod";

import {
  normalizeHouseholdPlan,
  type HouseholdQueryPlan,
  type HouseholdVocabulary,
} from "@/lib/ai/household-query-schema";
import type { HouseholdPlanInput, HouseholdPlanResult } from "@/lib/ai/types";
import type { Locale } from "@/lib/preferences";

import { proposalFromPlan, type HouseholdProposal } from "@/features/household/proposal";

import { concernsHousehold, mayConcernHousehold } from "./household-intent";

type RpcResult = { data: unknown; error: { code?: string } | null };

/** The one thing this module needs from Supabase: an RPC in the `casa` schema. */
export type HouseholdRpcClient = {
  schema(name: "casa"): { rpc(name: string, args?: Record<string, unknown>): PromiseLike<RpcResult> };
};

const vocabularySchema = z.object({
  has_household: z.boolean(),
  expense_categories: z.array(z.string()).max(200),
  income_categories: z.array(z.string()).max(200),
  chores: z.array(z.string()).max(200),
});

/**
 * ADR-199. What a record may be built from. Its own function, so a project
 * that has the query functions and not yet the write ones keeps answering
 * questions: without this answer there are simply no proposals.
 */
const writeVocabularySchema = z.object({
  has_household: z.literal(true),
  me: z.string().max(120),
  people: z.array(z.string().min(1).max(120)).max(12),
});

const money = z.number().finite();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const rowSchema = z.object({
  date: day,
  description: z.string().nullable(),
  category: z.string().nullable(),
  origin: z.string().nullable(),
  amount: money,
});

const financeResultSchema = z.object({
  kind: z.enum(["expense", "income"]),
  period: z.object({
    since: day.nullable(),
    until: day.nullable(),
    today: day,
    include_future: z.boolean(),
  }),
  count: z.number().int().nonnegative(),
  total: money,
  average: money.nullable(),
  first_date: day.nullable(),
  last_date: day.nullable(),
  group_by: z.enum(["none", "category", "month", "description"]),
  groups: z.array(z.object({ key: z.string().nullable(), total: money, count: z.number().int() })).max(24),
  groups_total: z.number().int().nonnegative(),
  recent: z.array(rowSchema).max(10),
  largest: z.array(rowSchema).max(5),
  schedule: z
    .array(
      z.object({
        description: z.string().nullable(),
        paid_count: z.number().int(),
        paid_total: money,
        remaining_count: z.number().int(),
        remaining_total: money,
        installment_amount: money.nullable(),
        first_date: day,
        next_date: day.nullable(),
        last_date: day,
      }),
    )
    .max(10),
  schedule_total: z.number().int().nonnegative(),
});

const choresResultSchema = z.object({
  today: day,
  chores: z
    .array(
      z.object({
        title: z.string(),
        frequency_days: z.number().int().nullable(),
        next_due_date: day.nullable(),
        days_overdue: z.number().int().nullable(),
        completions: z.number().int().nonnegative(),
        recent: z.array(z.object({ date: day.nullable(), by: z.string().nullable(), notes: z.string().nullable() })).max(5),
      }),
    )
    .max(12),
});

export type FinanceResult = z.infer<typeof financeResultSchema>;
export type ChoresResult = z.infer<typeof choresResultSchema>;

/** Owner text printed on one line: no line breaks, bounded length. */
function oneLine(value: string | null, max = 120): string {
  const text = (value ?? "").replace(/\s+/gu, " ").trim();
  if (text === "") return "(empty)";
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** An amount exactly as the database returned it, to two places. Formatting, not arithmetic. */
function brl(amount: number): string {
  return `BRL ${amount.toFixed(2)}`;
}

/** The lines the answering model reads for a finance query. English on purpose: it is model input. */
export function formatFinanceFacts(
  plan: Extract<HouseholdQueryPlan, { domain: "finance" }>,
  result: FinanceResult,
): string {
  const lines: string[] = [];
  const period = result.period.since === null && result.period.until === null
    ? "all dates"
    : `${result.period.since ?? "the first record"} to ${result.period.until ?? "the last record"}`;
  lines.push(
    `Query: ${result.kind === "income" ? "incomes" : "expenses"}`
      + `; description contains any of: ${plan.terms.length === 0 ? "(no filter)" : plan.terms.map((term) => JSON.stringify(term)).join(", ")}`
      + `; categories: ${plan.categories.length === 0 ? "(all)" : plan.categories.map((category) => JSON.stringify(category)).join(", ")}`
      + `; period: ${period}`
      + `; ${result.period.include_future ? "rows dated after today ARE included" : `rows dated after today (${result.period.today}) are excluded`}.`,
  );
  if (result.count === 0) {
    lines.push("Result: no matching row. The owner may have recorded it under other words, or not at all.");
  } else {
    lines.push(
      `Total: ${brl(result.total)} across ${result.count} row(s)`
        + (result.average === null ? "" : `; average per row ${brl(result.average)}`)
        + `; first on ${result.first_date}, last on ${result.last_date}.`,
    );
  }
  if (result.groups.length > 0) {
    lines.push(`Totals by ${result.group_by}${result.groups_total > result.groups.length ? ` (first ${result.groups.length} of ${result.groups_total})` : ""}:`);
    for (const group of result.groups) lines.push(`- ${oneLine(group.key, 80)}: ${brl(group.total)} (${group.count} row(s))`);
  }
  const printRows = (title: string, rows: FinanceResult["recent"]) => {
    if (rows.length === 0) return;
    lines.push(title);
    for (const row of rows) {
      lines.push(`- ${row.date} | ${oneLine(row.description)} | ${oneLine(row.category, 60)} | ${oneLine(row.origin, 60)} | ${brl(row.amount)}`);
    }
  };
  printRows(`Most recent matching rows (up to 10 of ${result.count}):`, result.recent);
  if (result.count > result.recent.length) printRows("Largest matching rows:", result.largest);
  if (plan.wantSchedule) {
    if (result.schedule.length === 0) {
      lines.push("Paid versus remaining: no matching description has a row dated after today.");
    } else {
      lines.push(
        `Paid versus remaining, per description that still has rows dated after ${result.period.today}`
          + `${result.schedule_total > result.schedule.length ? ` (first ${result.schedule.length} of ${result.schedule_total})` : ""}:`,
      );
      for (const item of result.schedule) {
        lines.push(
          `- ${oneLine(item.description)}: paid ${item.paid_count} row(s) = ${brl(item.paid_total)}`
            + `; remaining ${item.remaining_count} row(s) = ${brl(item.remaining_total)}`
            + (item.installment_amount === null ? "" : `; each row ${brl(item.installment_amount)}`)
            + `; first ${item.first_date}; next ${item.next_date ?? "none"}; last ${item.last_date}.`,
        );
      }
    }
  }
  return lines.join("\n");
}

/** The lines the answering model reads for a chores query. */
export function formatChoresFacts(result: ChoresResult): string {
  if (result.chores.length === 0) return "Query: house chores. Result: no matching chore.";
  const lines: string[] = [`Query: house chores, as of ${result.today}.`];
  for (const chore of result.chores) {
    const due = chore.next_due_date === null
      ? "no due date"
      : `next due ${chore.next_due_date}${chore.days_overdue !== null && chore.days_overdue > 0 ? ` (${chore.days_overdue} day(s) overdue)` : ""}`;
    lines.push(
      `Chore ${JSON.stringify(oneLine(chore.title))}: ${chore.frequency_days === null ? "no set frequency" : `every ${chore.frequency_days} day(s)`}`
        + `; ${due}; recorded as done ${chore.completions} time(s).`,
    );
    if (chore.recent.length === 0) {
      lines.push("- never recorded as done.");
    } else {
      chore.recent.forEach((record, index) => {
        lines.push(
          `- ${index === 0 ? "last done" : "before that"}: ${record.date ?? "unknown date"} by ${oneLine(record.by, 60)}`
            + (record.notes ? ` (note: ${oneLine(record.notes)})` : ""),
        );
      });
    }
  }
  return lines.join("\n");
}

export type HouseholdFactsInput = {
  readonly client: HouseholdRpcClient;
  readonly question: string;
  readonly locale: Locale;
  /** The owner's local date, `YYYY-MM-DD`. */
  readonly today: string;
  /** Calls the background model. Injected so the path is testable without a provider. */
  readonly plan: (input: HouseholdPlanInput) => Promise<HouseholdPlanResult>;
  /** Writes the planner's cost to the ledger. Awaited before the plan is used. */
  readonly recordUsage: (result: HouseholdPlanResult) => Promise<unknown>;
  /** A fresh request id for a proposal (ADR-199). Injected so the path is deterministic under test. */
  readonly newId?: () => string;
};

/**
 * What the household gave this turn: figures to answer a question from
 * (ADR-195), or a record to propose because the owner said something happened
 * (ADR-199). Never both, and a proposal is never a write.
 */
export type HouseholdTurn =
  | { readonly kind: "facts"; readonly facts: string }
  | { readonly kind: "proposal"; readonly proposal: HouseholdProposal };

/**
 * The household figures for this question, or `null` when there are none to
 * give — because the question is not about the household, the owner has none,
 * or anything on the path failed.
 */
export async function loadHouseholdFacts(input: HouseholdFactsInput): Promise<string | null> {
  const turn = await loadHouseholdTurn(input);
  return turn?.kind === "facts" ? turn.facts : null;
}

/**
 * The same path, with its second ending (ADR-199): when the owner states that
 * something happened, the plan is a record and the turn is a proposal.
 * Everything that made the first ending safe holds here too: the free gates,
 * the ledger before the plan is used, and `null` on any fault.
 */
export async function loadHouseholdTurn(input: HouseholdFactsInput): Promise<HouseholdTurn | null> {
  if (!mayConcernHousehold(input.question)) return null;
  try {
    const casa = input.client.schema("casa");
    const [vocabularyResult, writeVocabularyResult] = await Promise.all([
      casa.rpc("brain_vocabulary"),
      // Its failure only means no proposals: it must not cost the question its answer.
      Promise.resolve(casa.rpc("brain_write_vocabulary")).catch(() => ({ data: null, error: { code: "unavailable" } })),
    ]);
    if (vocabularyResult.error) return null;
    const parsedVocabulary = vocabularySchema.safeParse(vocabularyResult.data);
    if (!parsedVocabulary.success || !parsedVocabulary.data.has_household) return null;
    const writeVocabulary = writeVocabularyResult.error ? null : writeVocabularySchema.safeParse(writeVocabularyResult.data);
    const writesAvailable = writeVocabulary?.success === true;
    const vocabulary: HouseholdVocabulary = {
      expenseCategories: parsedVocabulary.data.expense_categories,
      incomeCategories: parsedVocabulary.data.income_categories,
      chores: parsedVocabulary.data.chores,
      // Everyone but the owner: "null" already means the owner did it.
      people: writesAvailable
        ? writeVocabulary.data.people.filter((person) => person !== writeVocabulary.data.me)
        : [],
    };
    if (!concernsHousehold(input.question, vocabulary.chores)) return null;

    const planned = await input.plan({
      question: input.question,
      locale: input.locale === "en" ? "en" : "pt-BR",
      today: input.today,
      vocabulary,
    });
    // The ledger first, before the plan is used, as every AI call in the product.
    await input.recordUsage(planned);

    const plan = normalizeHouseholdPlan(planned.plan, vocabulary, input.today);
    if (plan === null) return null;

    if (plan.domain === "record_expense" || plan.domain === "record_chore") {
      if (!writesAvailable) return null;
      return { kind: "proposal", proposal: proposalFromPlan(plan, (input.newId ?? (() => crypto.randomUUID()))()) };
    }

    if (plan.domain === "chores") {
      const { data, error } = await casa.rpc("brain_query_chores", {
        p_request: { titles: plan.titles, today: input.today },
      });
      if (error) return null;
      const result = choresResultSchema.safeParse(data);
      return result.success ? { kind: "facts", facts: formatChoresFacts(result.data) } : null;
    }

    const { data, error } = await casa.rpc("brain_query_finances", {
      p_request: {
        kind: plan.kind,
        terms: plan.terms,
        categories: plan.categories,
        since: plan.since,
        until: plan.until,
        today: input.today,
        include_future: plan.includeFuture,
        group_by: plan.groupBy,
        want_schedule: plan.wantSchedule,
      },
    });
    if (error) return null;
    const result = financeResultSchema.safeParse(data);
    return result.success ? { kind: "facts", facts: formatFinanceFacts(plan, result.data) } : null;
  } catch {
    return null;
  }
}
