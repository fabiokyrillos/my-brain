import type { SupabaseClient } from "@supabase/supabase-js";
import { launched } from "./bulk.ts";
import { formatMoney, methodLabel, monthLabel, namedMonth, uncut } from "./finance.ts";
import { finals } from "./statement.ts";
import type { PaymentMethod } from "./vocab.ts";

// "Sai da conta": what is paid in a month, which is not what was bought in it. Every figure is one that `account_month`
// gives; here they are only put in words, and nothing is added, subtracted or counted.

/** A part of the forecast: how much, and how many it is made of. */
type Part = { total: number; items: number };

/** The answer of `account_month`; the comments of its two migrations say what each is. `cards_total`: what the invoices of the month are foreseen to be. */
export type Account = {
  /** The first day of the month, and the day of the house. */
  month: string;
  today: string;
  state: "past" | "current" | "ahead";
  invoices: { id: string; bank: string; cards: string[]; due_on: string; closed_on: string | null; total: number | null }[];
  invoices_total: number;
  invoices_without_total: number;
  direct: ({ method: PaymentMethod } & Part)[];
  direct_total: number;
  income_total: number;
  income_items: number;
  out_total: number;
  left: number | null;
  missing: { bank: string; have: number; usual: number }[];
  forecast: { cards: ({ bank: string } & Part)[]; other_cards: Part; card_recurring: Part; direct_later: Part; direct_recurring: Part; cards_total: number; total: number } | null;
  total: number;
};

/** `account_month`, of a `YYYY-MM` month. */
export async function readAccount(db: SupabaseClient, month: string): Promise<Account> {
  const { data, error } = await db.rpc("account_month", { p_month: `${month}-01` });
  if (error) throw new Error(`account_month failed: ${error.message}`);
  return data as Account;
}

export const FORECAST = "Previsto";
/** What "Importar fatura" says of it too. */
/** The sentence of a month with nothing else to say of it. */
const MADE = "O que é pago neste mês: as faturas que vencem nele e o que foi pago sem cartão.";
const NO_TOTAL = "sem o total da fatura";
/** Beside the name of a month that lacks a statement. */
export const PARTIAL = "parcial";
export const NO_INVOICES = "Nenhuma fatura que vence neste mês foi importada.";
export const SOME_WITHOUT_TOTAL = "Fatura sem total não entra na soma.";

/** The heading of a `YYYY-MM` month; the one of a month to come has the mark `FORECAST` beside it. */
export const accountTitle = (state: Account["state"], month: string, today: string) => `${state === "ahead" ? "Previsto para sair" : "Sai da conta"} em ${namedMonth(month, today)}`;

const foreseen = (a: Pick<Account, "forecast">) => a.forecast !== null && a.forecast.total > 0;

/** The sentence under the figure: what it is made of. */
export function accountWords(a: Account) {
  if (a.state === "ahead") return "Só o que já se sabe: o que está lançado e os custos de todo mês. As compras do dia a dia que ainda não foram lançadas não entram.";
  if (a.state === "past" && a.invoices.length === 0 && a.missing.length === 0) return "Nenhuma fatura com vencimento neste mês foi importada. Aqui está só o que foi pago sem cartão.";
  if (a.state === "current" && a.forecast && foreseen(a)) return `${uncut(a.out_total)} já certos e ${uncut(a.forecast.total)} previstos.`;
  return MADE;
}

/** The banks whose statement a past month lacks, or null: one with some of them says how many it has. */
export function missingWords(missing: Account["missing"]) {
  if (missing.length === 0) return null;
  const banks = missing.map((m) => (m.have > 0 ? `${m.bank} (${m.have} de ${m.usual})` : m.bank));
  return `Falta fatura neste mês: ${banks.join(", ")}. O total está menor do que o que saiu de verdade.`;
}

/** A line of the block: `total` is null for a statement that has none, and `words` say so. */
export type AccountRow = { key: string; name: string; under: string; total: number | null; words?: string; method?: PaymentMethod };
/** Some lines under a heading. `marked`: with `FORECAST` beside it; `note`: what is said after them. */
export type AccountPart = { title: string; rows: AccountRow[]; forecast: boolean; marked?: boolean; note?: string };

function invoiceRow(i: Account["invoices"][number], today: string): AccountRow {
  return {
    key: i.id,
    name: [i.bank, finals(i.cards)].filter(Boolean).join(" · "),
    under: `${i.due_on < today ? "venceu" : "vence"} dia ${Number(i.due_on.slice(8))}`,
    total: i.total,
    ...(i.total === null ? { words: NO_TOTAL } : {}),
  };
}

/** The statements of the month one by one; `coming`: its day has not passed. */
export const invoiceRows = (a: Account) => a.invoices.map((i) => ({ ...invoiceRow(i, a.today), coming: i.due_on >= a.today }));

/** What is foreseen, as the lines that have something, by what each stands on. */
function forecastRows(f: NonNullable<Account["forecast"]>) {
  const row = (name: string, p: Part, under: string): AccountRow[] => (p.items > 0 ? [{ key: name, name, under, total: p.total }] : []);
  return {
    cards: [
      ...f.cards.flatMap((c) => row(c.bank, c, c.items === 1 ? "1 compra ou parcela já lançada" : `${c.items} compras e parcelas já lançadas`).map((r) => ({ ...r, key: `banco ${c.bank}` }))),
      ...row("Outras compras no cartão", f.other_cards, `${f.other_cards.items} do mês anterior, sem fatura conhecida`),
    ],
    costs: [
      ...row("Custos de todo mês no cartão", f.card_recurring, `${f.card_recurring.items} pela média`),
      ...row("Custos de todo mês fora do cartão", f.direct_recurring, `${f.direct_recurring.items} ainda sem lançamento, pela média`),
    ],
    later: row("Já lançado sem cartão para depois de hoje", f.direct_later, launched(f.direct_later.items)),
  };
}

/** Everything the block has under its figure, each with a heading; what has nothing in it is left out. */
export function accountParts(a: Account): AccountPart[] {
  const parts: AccountPart[] = [
    { title: "Faturas que vencem no mês", rows: a.invoices.map((i) => invoiceRow(i, a.today)), forecast: false, note: a.invoices_without_total > 0 ? SOME_WITHOUT_TOTAL : undefined },
    {
      title: a.state === "current" ? "Pago sem cartão, até hoje" : "Pago sem cartão",
      rows: a.direct.map((d) => ({ key: d.method, name: methodLabel(d.method), under: launched(d.items), total: d.total, method: d.method })),
      forecast: false,
    },
  ];
  if (a.forecast && foreseen(a)) {
    const { cards, costs, later } = forecastRows(a.forecast);
    if (a.state === "current") {
      parts.push({ title: "Ainda previsto", rows: [...cards, ...costs, ...later], forecast: true, marked: true, note: "A previsão de um banco sai quando a fatura dele é importada." });
    } else {
      parts.push(
        { title: "Nos cartões, pelo que já está lançado", rows: cards, forecast: true },
        { title: "Custos de todo mês, pela média", rows: costs, forecast: true },
        { title: "Já lançado sem cartão", rows: later, forecast: true },
      );
    }
  }
  return parts.filter((p) => p.rows.length > 0);
}

/** What came in and what is left of it, under their names; null for a month to come, which has neither. */
export function accountFoot(a: Account) {
  if (a.left === null) return null;
  const current = a.state === "current";
  return {
    income: { label: current ? "Entrou até hoje" : "Entrou no mês", value: a.income_total },
    left: { label: current && foreseen(a) ? "Sobra do que já é certo" : "Sobra na conta", value: a.left },
  };
}

/** What "Resumo" opens with, of a `YYYY-MM` month: what is left in the account and what it is made of, or, of a month to come, what is foreseen to leave it. */
export function accountHero(a: Account, month: string) {
  const [foot, words] = [accountFoot(a), accountWords(a)];
  if (!foot) return { label: accountTitle(a.state, month, a.today), value: a.total, words };
  const made = `Entraram ${uncut(a.income_total)}${a.state === "current" ? " até hoje" : ""} e saem ${uncut(a.out_total)}.`;
  return {
    label: `${foot.left.value < 0 ? "Falta na conta" : foot.left.label} em ${namedMonth(month, a.today)}`,
    value: foot.left.value,
    words: words === MADE ? made : `${made} ${words}`,
  };
}
export const accountLink = (month: string, today: string) => `Ver a conta de ${namedMonth(month, today)}`;

const money = (value: number) => ({ amount: value, amount_text: formatMoney(value) });

/** What the assistant is given of a `YYYY-MM` month, as "Resumo" says it: no figure but those of `account_month`. */
export function accountGiven(a: Account, month: string) {
  const { state, forecast } = a;
  const missing = missingWords(a.missing);
  const foot = accountFoot(a);
  const notes = [
    ...(missing ? [`Say this too, in one short line: ${missing}`] : []),
    ...(state === "past" && a.invoices.length === 0 && !missing ? [`Say this too: ${accountWords(a)}`] : []),
    ...(a.invoices_without_total > 0 ? ["An invoice with no total is in no sum: say so."] : []),
    ...(forecast && forecast.total > 0 ? ["What is in forecast is foreseen, not certain: say it as such. The everyday purchases not launched yet are not in it: say so in one short line."] : []),
  ];
  return {
    month: monthLabel(month),
    state,
    title: accountTitle(state, month, a.today),
    total: money(a.total),
    ...(state === "ahead" ? {} : { certain: money(a.out_total) }),
    ...(forecast ? { foreseen: money(forecast.total) } : {}),
    invoices_total: money(a.invoices_total),
    ...(forecast ? { invoices_foreseen: money(forecast.cards_total) } : {}),
    paid_with_no_card: money(a.direct_total),
    ...(foot ? { came_in: money(foot.income.value), left: { said: foot.left.label, ...money(foot.left.value) } } : {}),
    parts: accountParts(a).map((p) => ({
      part: p.title,
      forecast: p.forecast,
      rows: p.rows.map((r) => ({ name: r.name, said: r.under, ...(r.total === null ? { amount_text: r.words } : money(r.total)) })),
    })),
    ...(notes.length ? { notes } : {}),
  };
}
