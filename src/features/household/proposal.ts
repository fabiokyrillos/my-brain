import { z } from "zod";
import type { HouseholdWritePlan } from "@/lib/ai/household-query-schema";
import type { Locale } from "@/lib/preferences";

/**
 * A household proposal (ADR-199): something the owner told Conversar happened,
 * shaped into a record Casa Amor Fluxo could hold, and waiting for a decision.
 *
 * ## What it is not
 *
 * It is not a write and it cannot become one by being read. A proposal is
 * stored with the message that made it; the only thing that writes is the
 * owner's click on "Confirmar", which reads the proposal back from that stored
 * message on the server and hands it to `casa.brain_apply_write`. The client
 * sends a message id and a decision, never the record.
 *
 * ## The id
 *
 * `id` is the request id of that write. The database applies an id at most
 * once, and a cancelled id never. So a double click, a resubmitted form and a
 * second tab all end in the same single record, and what became of a proposal
 * is a fact the database holds, not a flag this application has to keep true.
 */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const householdProposalSchema = z.discriminatedUnion("kind", [
  z
    .object({
      id: z.uuid(),
      kind: z.literal("expense"),
      description: z.string().min(1).max(200),
      amount: z.number().positive().max(1_000_000),
      date: day,
      category: z.string().min(1).max(120),
    })
    .strict(),
  z
    .object({
      id: z.uuid(),
      kind: z.literal("chore_done"),
      title: z.string().min(1).max(200),
      date: day,
      /** Someone the household records chores for, or null for the owner. */
      by: z.string().min(1).max(120).nullable(),
    })
    .strict(),
]);

export type HouseholdProposal = z.infer<typeof householdProposalSchema>;

/** Pure: a bounded write plan and a fresh request id, as the record to propose. */
export function proposalFromPlan(plan: HouseholdWritePlan, id: string): HouseholdProposal {
  return plan.domain === "record_expense"
    ? { id, kind: "expense", description: plan.description, amount: plan.amount, date: plan.date, category: plan.category }
    : { id, kind: "chore_done", title: plan.title, date: plan.date, by: plan.by };
}

/** The request `casa.brain_apply_write` takes for a confirmed proposal. */
export function writeRequestFor(proposal: HouseholdProposal, today: string): Record<string, unknown> {
  return proposal.kind === "expense"
    ? {
        kind: "expense",
        description: proposal.description,
        amount: proposal.amount,
        date: proposal.date,
        category: proposal.category,
        today,
      }
    : { kind: "chore_done", title: proposal.title, date: proposal.date, by: proposal.by ?? "", today };
}

export function formatProposalMoney(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(amount);
}

/** A calendar date with no time in it: formatted in UTC so no zone can move it. */
export function formatProposalDay(isoDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export const householdProposalCopy = {
  "pt-BR": {
    expenseAnswer: (p: { description: string; amount: string; day: string; category: string }) =>
      `Entendi uma despesa para lançar na Casa: **${p.description}**, **${p.amount}**, em ${p.day}, na categoria ${p.category}. Nada foi gravado: confirme abaixo.`,
    choreAnswer: (p: { title: string; day: string; by: string | null }) =>
      `Entendi que **${p.title}** foi feita ${p.by ? `por **${p.by}**` : "por você"} em ${p.day}. Nada foi gravado: confirme abaixo.`,
    cardTitleExpense: "Lançar despesa na Casa",
    cardTitleChore: "Marcar tarefa como feita",
    fields: { description: "Descrição", amount: "Valor", day: "Data", category: "Categoria", chore: "Tarefa", by: "Feita por", nextDue: "Próxima vez" },
    you: "Você",
    confirm: "Confirmar",
    cancel: "Cancelar",
    working: "Gravando…",
    applied: "Gravado na Casa",
    removed: "Gravado e depois apagado na Casa. Não existe mais.",
    cancelled: "Cancelado. Nada foi gravado.",
    failed: "Não consegui gravar. Nada foi alterado; tente de novo.",
    refused: "A Casa recusou este registro. Nada foi gravado.",
    unavailable: "Esta proposta não pode mais ser lida.",
  },
  en: {
    expenseAnswer: (p: { description: string; amount: string; day: string; category: string }) =>
      `I understood an expense to record in Household: **${p.description}**, **${p.amount}**, on ${p.day}, under ${p.category}. Nothing was saved: confirm below.`,
    choreAnswer: (p: { title: string; day: string; by: string | null }) =>
      `I understood that **${p.title}** was done ${p.by ? `by **${p.by}**` : "by you"} on ${p.day}. Nothing was saved: confirm below.`,
    cardTitleExpense: "Record an expense in Household",
    cardTitleChore: "Mark a chore as done",
    fields: { description: "Description", amount: "Amount", day: "Date", category: "Category", chore: "Chore", by: "Done by", nextDue: "Next time" },
    you: "You",
    confirm: "Confirm",
    cancel: "Cancel",
    working: "Saving…",
    applied: "Saved in Household",
    removed: "Saved and later deleted in Household. It no longer exists.",
    cancelled: "Cancelled. Nothing was saved.",
    failed: "I could not save it. Nothing changed; try again.",
    refused: "Household refused this record. Nothing was saved.",
    unavailable: "This proposal can no longer be read.",
  },
} as const;

/**
 * The turn's answer for a proposal. A fixed sentence built from the bounded
 * plan, never model prose: what the owner is asked to confirm is exactly what
 * would be written, and no model stands between the two.
 */
export function proposalAnswer(proposal: HouseholdProposal, locale: Locale): string {
  const copy = householdProposalCopy[locale];
  const dayLabel = formatProposalDay(proposal.date, locale);
  return proposal.kind === "expense"
    ? copy.expenseAnswer({
        description: proposal.description,
        amount: formatProposalMoney(proposal.amount, locale),
        day: dayLabel,
        category: proposal.category,
      })
    : copy.choreAnswer({ title: proposal.title, day: dayLabel, by: proposal.by });
}

/** What became of a proposal, as `casa.brain_write_status` reports it. */
const statusSchema = z.record(
  z.string(),
  z
    .object({
      kind: z.enum(["expense", "chore_done", "cancelled"]),
      chore: z.object({ next_due_date: day, by: z.string() }).partial().optional(),
      removed: z.boolean().optional(),
    })
    .passthrough(),
);

export type HouseholdProposalOutcome =
  | { readonly state: "pending" }
  | { readonly state: "applied"; readonly nextDue: string | null; readonly by: string | null }
  /** Written, then deleted in Casa by the household: the row no longer exists. */
  | { readonly state: "removed" }
  | { readonly state: "cancelled" };

/** Pure: the status answer, as one outcome per proposal id. Unknown ids are pending. */
export function proposalOutcomes(data: unknown, ids: readonly string[]): ReadonlyMap<string, HouseholdProposalOutcome> {
  const parsed = statusSchema.safeParse(data);
  const outcomes = new Map<string, HouseholdProposalOutcome>();
  for (const id of ids) {
    const row = parsed.success ? parsed.data[id] : undefined;
    if (!row) outcomes.set(id, { state: "pending" });
    else if (row.kind === "cancelled") outcomes.set(id, { state: "cancelled" });
    else if (row.removed === true) outcomes.set(id, { state: "removed" });
    else outcomes.set(id, { state: "applied", nextDue: row.chore?.next_due_date ?? null, by: row.chore?.by ?? null });
  }
  return outcomes;
}
