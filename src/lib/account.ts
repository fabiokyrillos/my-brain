import type { SupabaseClient } from "@supabase/supabase-js";
import { launched } from "./bulk.ts";
import { type Piece, inAndOut } from "./chart.ts";
import { formatMoney, methodLabel, monthLabel, monthName, namedMonth, spanWords, uncut } from "./finance.ts";
import { finals } from "./statement.ts";
import type { PaymentMethod } from "./vocab.ts";

// "Sai da conta": what is paid in a month, which is not what was bought in it. Every figure is one that `account_month` or
// `month_verdict` gives; here they are only put in words, and nothing is added, subtracted or counted.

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

/** The answer of `month_verdict`, over that of `account_month`; the comment of its migration says what each is. */
export type Verdict = {
  month: string;
  today: string;
  state: Account["state"];
  income_in: number;
  income_later: number;
  /** The median of the `usual_months` (`YYYY-MM`); null with fewer than three. */
  income_usual: number | null;
  usual_months: string[];
  income_to_come: number;
  income_expected: number;
  out_paid: number;
  out_due: number;
  out_foreseen: number;
  out_expected: number;
  left_certain: number | null;
  left: number;
  verdict: "folgado" | "justo" | "negativo" | null;
  verdict_why: "missing" | "ahead" | "no_usual" | "nothing_out" | "no_income" | null;
};

/** `month_verdict`, of a `YYYY-MM` month. */
export async function readVerdict(db: SupabaseClient, month: string): Promise<Verdict> {
  const { data, error } = await db.rpc("month_verdict", { p_month: `${month}-01` });
  if (error) throw new Error(`month_verdict failed: ${error.message}`);
  return data as Verdict;
}

/** `month_series`: the verdict of so many months in a row, from a `YYYY-MM` one, in one call. */
export async function readSeries(db: SupabaseClient, from: string, months: number): Promise<Verdict[]> {
  const { data, error } = await db.rpc("month_series", { p_from: `${from}-01`, p_months: months });
  if (error) throw new Error(`month_series failed: ${error.message}`);
  return data as Verdict[];
}

export const FORECAST = "Previsto";
/** The sentence of a month with nothing else to say of it. */
const MADE = "O que é pago neste mês: as faturas que vencem nele e o que foi pago sem cartão.";
const NO_TOTAL = "sem o total da fatura";
/** Beside the name of a month that lacks a statement. */
export const PARTIAL = "parcial";
const SOME_WITHOUT_TOTAL = "Fatura sem total não entra na soma.";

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

/** One of the two bars of a month, on the scale of both: its name, its amount, and `said`, the whole of it in words, its parts too. */
export type HeroBar = { name: "Entra" | "Sai"; value: number; pieces: Piece[]; said: string };

/** What "Resumo" opens with. The last two only with the verdict of the month. */
export type Hero = {
  /** What it is, without its month, which stands over it; `label` has both. */
  what: string;
  label: string;
  /** Without its sign when the words say that it lacks. */
  value: number;
  /** Null for what is only foreseen to leave, which is neither. */
  good: boolean | null;
  /** What comes in, when there is a figure of it, and what leaves. */
  bars: HeroBar[];
  /** What a usual income would leave of a month to come: a forecast. */
  usual?: string;
  /** The verdict, in words; `bad`: under zero. */
  tag?: { text: string; bad: boolean };
};

type Named = { name: string; value: number };
const partsSaid = (of: Named, parts: Named[]) => {
  const some = parts.filter((p) => p.value > 0).map((p) => `${p.name.toLowerCase()} ${uncut(p.value)}`);
  return `${of.name} ${uncut(of.value)}${some.length > 0 ? `: ${some.join(", ")}` : ""}`;
};

/** The two bars, or that of what leaves alone, of a month to come. */
function barsOf(income: { came: number; coming: number; all: number } | null, out: number, parts: Named[]): HeroBar[] {
  const pieces = inAndOut({ came: income?.came ?? 0, coming: income?.coming ?? 0, out, ahead: income === null });
  return [
    ...(income ? [{ name: "Entra" as const, value: income.all, pieces: pieces.income, said: partsSaid({ name: "Entra", value: income.all }, [{ name: IN_PARTS[0], value: income.came }, { name: IN_PARTS[1], value: income.coming }]) }] : []),
    { name: "Sai" as const, value: out, pieces: pieces.out, said: partsSaid({ name: "Sai", value: out }, parts) },
  ];
}
/** What comes in, by how sure it is. */
export const IN_PARTS = ["Já entrou", "Ainda deve entrar"] as const;

/** The same without the verdict, of a `YYYY-MM` month: what is left in the account, or, of a month to come, what is foreseen to leave it. */
export function accountHero(a: Account, month: string): Hero {
  const foot = accountFoot(a);
  if (!foot) return { what: "Previsto para sair", label: accountTitle(a.state, month, a.today), value: a.total, good: null, bars: barsOf(null, a.total, []) };
  const what = foot.left.value < 0 ? "Falta na conta" : foot.left.label;
  return {
    what,
    label: `${what} em ${namedMonth(month, a.today)}`,
    value: Math.abs(foot.left.value),
    good: foot.left.value >= 0,
    bars: barsOf({ came: a.income_total, coming: 0, all: a.income_total }, a.out_total, []),
  };
}

/** An amount whose sign its words say. */
const unsigned = (value: number) => uncut(Math.abs(value));

/** How what is left is said: of a month that is over, of the current one while something is still expected, and once nothing is. */
function leftSaid(v: Verdict) {
  const [good, bad] =
    v.state === "past" ? ["Sobrou", "Faltou"] : v.income_to_come > 0 || v.out_due > 0 || v.out_foreseen > 0 ? ["Deve sobrar", "Deve faltar"] : ["Sobra", "Falta"];
  return `${v.left < 0 ? bad : good} na conta`;
}

const verdictSaid = (v: Verdict) => (v.verdict ? `Mês ${v.verdict}` : null);
export const NO_USUAL = "Ainda não há meses completos para prever a renda.";

/** What leaves the account in a month, by how sure it is. */
const outParts = (v: Verdict): Named[] => [
  { name: "Já saiu", value: v.out_paid },
  { name: "Ainda vence", value: v.out_due },
  { name: FORECAST, value: v.out_foreseen },
];

/**
 * What a month to come would leave, and of which income it speaks: of what is already launched for it when the database
 * counted that and not a usual month, which is when the two are the same figure. Null when it has neither.
 */
function wouldLeave(v: Verdict) {
  const launchedOnly = v.income_later > 0 && v.income_to_come === v.income_later && v.income_to_come !== v.income_usual;
  if (!launchedOnly && v.income_usual === null) return null;
  return `Com a renda ${launchedOnly ? "já lançada" : "de costume"}, ${v.left < 0 ? "faltariam" : "sobrariam"}`;
}
const BEFORE_THE_DAY = "antes das compras do dia a dia";

/** What "Resumo" opens with, by the verdict of a `YYYY-MM` month: what is left with all that is expected, and the two that it stands between. */
export function verdictHero(a: Account, v: Verdict, month: string): Hero {
  if (v.state === "ahead") {
    const would = wouldLeave(v);
    return {
      what: "Previsto para sair",
      label: accountTitle(v.state, month, v.today),
      value: v.out_expected,
      good: null,
      bars: barsOf(null, v.out_expected, outParts(v)),
      ...(would ? { usual: `${would} ${unsigned(v.left)} ${BEFORE_THE_DAY}.` } : {}),
    };
  }
  const said = verdictSaid(v);
  const what = leftSaid(v);
  return {
    what,
    label: `${what} em ${namedMonth(month, v.today)}`,
    value: Math.abs(v.left),
    good: v.left >= 0,
    bars: barsOf({ came: v.income_in, coming: v.income_to_come, all: v.income_expected }, v.out_expected, outParts(v)),
    ...(said ? { tag: { text: said, bad: v.verdict === "negativo" } } : {}),
  };
}

/** What closes the sheet of a month: what is left with what is certain alone, when that is another figure than the one it opens with; else what is left in the account. Null for a month to come. */
export function certainLeft(a: Account, v: Verdict | null) {
  if (v && v.state === "current" && v.left_certain !== null && v.left_certain !== v.left) return { label: `Pelo que já é certo, ${v.left_certain < 0 ? "falta" : "sobra"}`, value: Math.abs(v.left_certain) };
  return accountFoot(a)?.left ?? null;
}

/**
 * The line of money of Hoje: what "Resumo" opens with, the same strings, and what it says of the month beside that: that a
 * statement is missing, the verdict, or, with neither because no usual income is known yet, that in few words. `short`: the
 * label with neither the account nor the month, "Deve sobrar", "Sobra no mês".
 */
export function moneyLine(a: Account, v: Verdict | null, month: string): { label: string; short: string; amount: string; state: { text: string; look: "good" | "plain" | "bad" | "warning" } | null } {
  const { label, value, tag } = v ? verdictHero(a, v, month) : accountHero(a, month);
  const state =
    a.missing.length > 0
      ? ({ text: PARTIAL, look: "warning" } as const)
      : tag
        ? ({ text: tag.text, look: tag.bad ? "bad" : v?.verdict === "folgado" ? "good" : "plain" } as const)
        : v?.verdict_why === "no_usual"
          ? ({ text: "Renda ainda sem previsão", look: "plain" } as const)
          : null;
  const said = v ? leftSaid(v).replace(" na conta", "") : label.split(" ")[0];
  return { label, short: said.startsWith("Deve") ? said : `${said} no mês`, amount: formatMoney(value), state };
}

/** What the chart of the months around says of one of them. `values`: what left, what is due and what is foreseen, as `OUT_PARTS` names them. */
export type MonthOut = { month: string; name: string; open: string; whole: number; values: number[]; ahead: boolean; foreseen: boolean; said: string };
export const OUT_PARTS = ["Já saiu", "Ainda vence", FORECAST];

/** `shown`: the `YYYY-MM` month that "Resumo" is of. */
export function monthOut(v: Verdict, shown?: string): MonthOut {
  const [month, parts] = [v.month.slice(0, 7), outParts(v)];
  const name = monthLabel(month);
  const words = [formatMoney(v.out_expected), ...parts.filter((p) => p.value > 0).map((p) => `${p.name.toLowerCase()} ${formatMoney(p.value)}`), month === shown ? "o mês do Resumo" : ""];
  return {
    month,
    name,
    open: `Abrir ${monthName(month)}`,
    whole: v.out_expected,
    values: parts.map((p) => p.value),
    ahead: v.state === "ahead",
    foreseen: v.out_foreseen !== 0,
    said: `${name[0].toUpperCase()}${name.slice(1)}: ${words.filter(Boolean).join(", ")}`,
  };
}

/** The line of what usually comes in, over those columns; null when there is no usual month. It is the same whatever the month. */
export function usualLevel(series: Verdict[]) {
  const usual = series[0]?.income_usual ?? null;
  return usual === null ? null : { value: usual, name: "entra no costume", said: `A linha é o que entra no costume: ${formatMoney(usual)}` };
}

/** Under the title of that chart, when any of its months is to come. */
export const COMING = "Dos meses que vêm, só o que já se sabe.";
export const comingWords = (series: Verdict[]) => (series.some((v) => v.state === "ahead") ? COMING : null);

/** What counts as a usual income, and of which months; null when there is none. */
export const usualWords = (v: Verdict) => (v.income_usual === null ? null : `Renda de costume: a mediana de ${spanWords(v.usual_months)}, ${uncut(v.income_usual)}`);

/** The name of the sheet with all that is known of the account of a month. */
export const accountName = (month: string, today: string) => `A conta de ${namedMonth(month, today)}`;
export const accountLink = (month: string, today: string) => `Ver a conta de ${namedMonth(month, today)}`;

const money = (value: number) => ({ amount: value, amount_text: formatMoney(value) });

/** The figures of the verdict, as the assistant is given them: an amount that lacks is written without its sign, as `said` says it. */
function verdictGiven(v: Verdict) {
  const left = (said: string, value: number) => ({ said, amount: value, amount_text: formatMoney(Math.abs(value)) });
  const said = verdictSaid(v);
  const would = v.state === "ahead" ? wouldLeave(v) : null;
  return {
    // Of a month to come with no usual income and none launched, what lacks would only be that nothing is known to come in.
    ...(v.state !== "ahead" ? { left: left(leftSaid(v), v.left) } : would ? { left: left(`${would}, ${BEFORE_THE_DAY}`, v.left) } : {}),
    ...(v.left_certain === null ? {} : { left_certain: left(`Pelo que já é certo, ${v.left_certain < 0 ? "falta" : "sobra"}`, v.left_certain) }),
    income_to_come: money(v.income_to_come),
    ...(v.income_usual === null ? {} : { income_usual: money(v.income_usual) }),
    out_paid: money(v.out_paid),
    out_due: money(v.out_due),
    out_foreseen: money(v.out_foreseen),
    ...(said ? { verdict: said } : {}),
  };
}

/** What the assistant is given of a `YYYY-MM` month, as "Resumo" says it: no figure but those of `account_month` and, when it could be read, of `month_verdict`. `attention`: the sentences of "Pede atenção", none when nothing asks for it, null when they could not be read. */
export function accountGiven(a: Account, month: string, verdict: Verdict | null = null, attention: string[] | null = null) {
  const { state, forecast } = a;
  const missing = missingWords(a.missing);
  const foot = accountFoot(a);
  const notes = [
    ...(missing ? [`Say this too, in one short line: ${missing}`] : []),
    ...(state === "past" && a.invoices.length === 0 && !missing ? [`Say this too: ${accountWords(a)}`] : []),
    ...(a.invoices_without_total > 0 ? ["An invoice with no total is in no sum: say so."] : []),
    ...(forecast && forecast.total > 0 ? ["What is in forecast is foreseen, not certain: say it as such. The everyday purchases not launched yet are not in it: say so in one short line."] : []),
    ...(verdict && state !== "past" && verdict.income_usual === null ? [`Say this too when asked what will be left: ${NO_USUAL}`] : []),
  ];
  const standing: Partial<ReturnType<typeof verdictGiven>> = verdict ? verdictGiven(verdict) : foot ? { left: { said: foot.left.label, ...money(foot.left.value) } } : {};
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
    ...(foot ? { came_in: money(foot.income.value) } : {}),
    ...standing,
    parts: accountParts(a).map((p) => ({
      part: p.title,
      forecast: p.forecast,
      rows: p.rows.map((r) => ({ name: r.name, said: r.under, ...(r.total === null ? { amount_text: r.words } : money(r.total)) })),
    })),
    ...(attention ? { attention } : {}),
    ...(notes.length ? { notes } : {}),
  };
}
