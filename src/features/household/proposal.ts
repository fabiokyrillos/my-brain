import { z } from "zod";
import type { HouseholdWritePlan } from "@/lib/ai/household-query-schema";
import type { Locale } from "@/lib/preferences";
import { importBatchProposalSchema } from "./import/batch";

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
  /** ADR-202: one item for the shopping list. */
  z
    .object({
      id: z.uuid(),
      kind: z.literal("shopping_item"),
      name: z.string().min(1).max(120),
      quantity: z.string().min(1).max(30).nullable(),
    })
    .strict(),
  /** ADR-203: several items in one confirmation. */
  z
    .object({
      id: z.uuid(),
      kind: z.literal("shopping_items"),
      items: z
        .array(z.object({ name: z.string().min(1).max(120), quantity: z.string().min(1).max(30).nullable() }).strict())
        .min(1)
        .max(12),
    })
    .strict(),
  /** ADR-203: an income, under an account the household already uses. */
  z
    .object({
      id: z.uuid(),
      kind: z.literal("income"),
      description: z.string().min(1).max(200),
      amount: z.number().positive().max(1_000_000),
      date: day,
      category: z.string().min(1).max(120),
      account: z.string().min(1).max(120),
    })
    .strict(),
  /** ADR-209: the lines of a CSV file the owner sent, written whole or not at all. */
  importBatchProposalSchema,
]);

export type HouseholdProposal = z.infer<typeof householdProposalSchema>;

/** What a chat turn can propose from the owner's words; a batch comes only from a file. */
export type ChatHouseholdProposal = Exclude<HouseholdProposal, { kind: "import_batch" }>;

/** Pure: a bounded write plan and a fresh request id, as the record to propose. */
export function proposalFromPlan(plan: HouseholdWritePlan, id: string): ChatHouseholdProposal {
  if (plan.domain === "record_shopping") {
    const [only] = plan.items;
    // One item keeps the shape (and the stored proposals) of ADR-202.
    return plan.items.length === 1 && only
      ? { id, kind: "shopping_item", name: only.name, quantity: only.quantity }
      : { id, kind: "shopping_items", items: plan.items.map((item) => ({ name: item.name, quantity: item.quantity })) };
  }
  if (plan.domain === "record_income") {
    return {
      id, kind: "income", description: plan.description, amount: plan.amount, date: plan.date,
      category: plan.category, account: plan.account,
    };
  }
  return plan.domain === "record_expense"
    ? { id, kind: "expense", description: plan.description, amount: plan.amount, date: plan.date, category: plan.category }
    : { id, kind: "chore_done", title: plan.title, date: plan.date, by: plan.by };
}

/** The request `casa.brain_apply_write` takes for a confirmed proposal. */
export function writeRequestFor(proposal: ChatHouseholdProposal, today: string): Record<string, unknown> {
  if (proposal.kind === "shopping_item") {
    return { kind: "shopping_item", name: proposal.name, quantity: proposal.quantity ?? "" };
  }
  if (proposal.kind === "shopping_items") {
    return { kind: "shopping_items", items: proposal.items.map((item) => ({ name: item.name, quantity: item.quantity ?? "" })) };
  }
  if (proposal.kind === "income") {
    return {
      kind: "income", description: proposal.description, amount: proposal.amount, date: proposal.date,
      category: proposal.category, account: proposal.account, today,
    };
  }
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
    shoppingAnswer: (p: { name: string; quantity: string | null }) =>
      `Entendi um item para a lista de compras da Casa: **${p.name}**${p.quantity ? ` (${p.quantity})` : ""}. Nada foi gravado: confirme abaixo.`,
    cardTitleExpense: "Lançar despesa na Casa",
    cardTitleChore: "Marcar tarefa como feita",
    shoppingManyAnswer: (p: { count: number }) =>
      `Entendi **${p.count} itens** para a lista de compras da Casa. Nada foi gravado: confirme abaixo.`,
    incomeAnswer: (p: { description: string; amount: string; day: string; category: string; account: string }) =>
      `Entendi um recebimento para lançar na Casa: **${p.description}**, **${p.amount}**, em ${p.day}, na categoria ${p.category}, conta ${p.account}. Nada foi gravado: confirme abaixo.`,
    cardTitleShopping: "Adicionar à lista de compras",
    cardTitleIncome: "Lançar recebimento na Casa",
    fields: { description: "Descrição", amount: "Valor", day: "Data", category: "Categoria", chore: "Tarefa", by: "Feita por", nextDue: "Próxima vez", item: "Item", quantity: "Quantidade", account: "Conta" },
    undo: "Desfazer",
    undoing: "Desfazendo…",
    undone: "Desfeito. O registro foi removido da Casa.",
    undoRefused: "Este registro não pode ser desfeito por aqui.",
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
    shoppingAnswer: (p: { name: string; quantity: string | null }) =>
      `I understood an item for the Household shopping list: **${p.name}**${p.quantity ? ` (${p.quantity})` : ""}. Nothing was saved: confirm below.`,
    cardTitleExpense: "Record an expense in Household",
    cardTitleChore: "Mark a chore as done",
    shoppingManyAnswer: (p: { count: number }) =>
      `I understood **${p.count} items** for the Household shopping list. Nothing was saved: confirm below.`,
    incomeAnswer: (p: { description: string; amount: string; day: string; category: string; account: string }) =>
      `I understood an income to record in Household: **${p.description}**, **${p.amount}**, on ${p.day}, under ${p.category}, account ${p.account}. Nothing was saved: confirm below.`,
    cardTitleShopping: "Add to the shopping list",
    cardTitleIncome: "Record an income in Household",
    fields: { description: "Description", amount: "Amount", day: "Date", category: "Category", chore: "Chore", by: "Done by", nextDue: "Next time", item: "Item", quantity: "Quantity", account: "Account" },
    undo: "Undo",
    undoing: "Undoing…",
    undone: "Undone. The record was removed from Household.",
    undoRefused: "This record cannot be undone from here.",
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
export function proposalAnswer(proposal: ChatHouseholdProposal, locale: Locale): string {
  const copy = householdProposalCopy[locale];
  if (proposal.kind === "shopping_item") return copy.shoppingAnswer({ name: proposal.name, quantity: proposal.quantity });
  if (proposal.kind === "shopping_items") return copy.shoppingManyAnswer({ count: proposal.items.length });
  const dayLabel = formatProposalDay(proposal.date, locale);
  if (proposal.kind === "income") {
    return copy.incomeAnswer({
      description: proposal.description,
      amount: formatProposalMoney(proposal.amount, locale),
      day: dayLabel,
      category: proposal.category,
      account: proposal.account,
    });
  }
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
      kind: z.enum(["expense", "income", "chore_done", "shopping_item", "shopping_items", "import_batch", "cancelled"]),
      chore: z.object({ next_due_date: day, by: z.string() }).partial().optional(),
      removed: z.boolean().optional(),
      undone: z.boolean().optional(),
      undoable: z.boolean().optional(),
      // ADR-209: what a batch wrote, counted and summed by the database.
      count: z.number().int().min(0).optional(),
      total: z.number().min(0).optional(),
      skipped: z.array(z.number().int()).optional(),
    })
    .passthrough(),
);

export type HouseholdProposalOutcome =
  | { readonly state: "pending" }
  | {
      readonly state: "applied";
      readonly nextDue: string | null;
      readonly by: string | null;
      /** ADR-202: the database can remove exactly what this wrote. */
      readonly undoable?: boolean;
      /** ADR-209: a batch's rows written and their total, and the duplicates it skipped. */
      readonly batch?: { readonly count: number; readonly total: number; readonly skipped: number };
    }
  /** Written, then undone by the owner from this card (ADR-202). */
  | { readonly state: "undone" }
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
    else if (row.undone === true) outcomes.set(id, { state: "undone" });
    else if (row.removed === true) outcomes.set(id, { state: "removed" });
    else {
      outcomes.set(id, {
        state: "applied",
        nextDue: row.chore?.next_due_date ?? null,
        by: row.chore?.by ?? null,
        ...(row.undoable === true ? { undoable: true } : {}),
        ...(row.kind === "import_batch" && row.count !== undefined && row.total !== undefined
          ? { batch: { count: row.count, total: row.total, skipped: row.skipped?.length ?? 0 } }
          : {}),
      });
    }
  }
  return outcomes;
}
