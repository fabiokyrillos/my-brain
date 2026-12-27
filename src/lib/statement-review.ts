/**
 * The review of a card statement before it is imported ("Importar fatura"): what was chosen for each line, which lines a
 * choice may also go to, what stays out, and what is sent. The page only draws it. No secrets; tested in
 * statement-review.test.ts.
 */
import { type Given, afterCategory, finals, givenBy, tally } from "./statement.ts";
import type { Subcategory } from "./subcategories.ts";
import { counted } from "./text.ts";
import { longDay } from "./time.ts";

/** What the review needs of a line of the file (`PreviewRow`). */
export type Line = {
  line: number;
  occurredOn: string;
  description: string;
  amount: string;
  cents: number;
  category: string;
  categoryId: string | null;
  subcategory: string;
  installmentNumber: number | null;
  installments: number | null;
  cardLast4: string | null;
  statementText: string;
  credit: boolean;
};
/** The lines of the file by what is known of them (`Preview`). */
export type Groups<T extends Line = Line> = { toLaunch: T[]; duplicates: T[]; earlierFound: T[]; earlierMissing: T[]; ignored: T[] };
type Invoice = { bank: string; invoiceDueOn: string; invoiceTotal: string | null; invoiceClosedOn: string | null; fileName: string };
type Category = { id: string; subcategories: Subcategory[] };

/** What a line goes with. `hand`: the subcategory chosen by a person, or taken away; without it the line has what the file says. */
export type Choice = { category: string; hand?: Given };
export type Choices = ReadonlyMap<number, Choice>;
export type Ticked = ReadonlySet<number>;

const subcategoriesOf = (categories: Category[], id: string) => categories.find((c) => c.id === id)?.subcategories ?? [];

/** The lines that may be launched, in the order in which they are sent. */
export const launchable = <T extends Line>({ toLaunch, duplicates, earlierMissing }: Groups<T>) => [...toLaunch, ...duplicates, ...earlierMissing];

/** Where a review starts: the new lines ticked, each with the category of the file. */
export const firstTicked = ({ toLaunch }: Groups): Ticked => new Set(toLaunch.map((r) => r.line));
export const firstChoices = (groups: Groups): Choices => new Map(launchable(groups).map((r) => [r.line, { category: r.categoryId ?? "" }]));

/** The subcategory that a line goes with. A new one that has been made in the meantime is that one. */
export function givenTo(row: Line, { category, hand }: Choice, categories: Category[]): Given {
  return hand && !hand.fresh ? hand : givenBy(hand?.fresh ?? row.subcategory, subcategoriesOf(categories, category));
}

/** The same line with another category: what was chosen by hand stays only when the new one has it. */
export const withCategory = ({ hand }: Choice, category: string, categories: Category[]): Choice => {
  const kept = afterCategory(hand, subcategoriesOf(categories, category));
  return kept ? { category, hand: kept } : { category };
};

const sameGiven = (a: Given, b: Given) => a.id === b.id && a.fresh.toLowerCase() === b.fresh.toLowerCase();
/** Whether a line goes with the same category and subcategory by one choice and by the other. */
export const isSame = (row: Line, a: Choice, b: Choice, categories: Category[]) => a.category === b.category && sameGiven(givenTo(row, a, categories), givenTo(row, b, categories));

/** Whether the person changed something: a tick, or what a line goes with. */
export function isChanged(groups: Groups, ticked: Ticked, choices: Choices, categories: Category[]) {
  const [first, was] = [firstTicked(groups), firstChoices(groups)];
  if (ticked.size !== first.size || [...ticked].some((line) => !first.has(line))) return true;
  return launchable(groups).some((r) => choices.get(r.line) !== undefined && !isSame(r, choices.get(r.line)!, was.get(r.line)!, categories));
}

/** The shop of a line, whatever its capitals and the spaces around it. */
const shopOf = (row: Line) => row.description.trim().toLowerCase();

/**
 * The other lines of the same shop that would take this choice: those that may be launched and do not go with it already.
 * `unset`: none of them has a category, so that nothing chosen would be lost. `choice`: what they would go with, whole.
 */
export function takers(row: Line, chosen: Choice, rows: Line[], choices: Choices, categories: Category[]) {
  const choice: Choice = { category: chosen.category, hand: givenTo(row, chosen, categories) };
  const others = chosen.category ? rows.filter((r) => r.line !== row.line && shopOf(r) === shopOf(row) && !isSame(r, choices.get(r.line) ?? { category: "" }, choice, categories)) : [];
  return { lines: others.map((r) => r.line), unset: others.length > 0 && others.every((r) => !choices.get(r.line)?.category), choice };
}

/** The same choice for some lines, and what each had, to be put back. */
export function choose(choices: Choices, lines: number[], choice: Choice) {
  const next = new Map(choices);
  for (const line of lines) next.set(line, choice);
  return next;
}
/** Puts back what those lines had, but for one that has been changed since. */
export function putBack(choices: Choices, lines: number[], choice: Choice, before: Choices) {
  const next = new Map(choices);
  for (const line of lines) if (next.get(line) === choice && before.has(line)) next.set(line, before.get(line)!);
  return next;
}

/** The new lines as the table has them: those that the file left without a category first. It is made once, when the file is read. */
export const inTable = <T extends Line>({ toLaunch }: Groups<T>) => [...toLaunch.filter((r) => !r.categoryId), ...toLaunch.filter((r) => r.categoryId)];

/** What `applyStatement` is given: the ticked lines, each with what it goes with. */
export function toApply(invoice: Invoice, groups: Groups, ticked: Ticked, choices: Choices, categories: Category[]) {
  const { bank, invoiceDueOn, invoiceTotal, invoiceClosedOn, fileName } = invoice;
  const earlier = new Set(groups.earlierMissing.map((r) => r.line));
  const rows = launchable(groups)
    .filter((r) => ticked.has(r.line))
    .map((r) => {
      const choice = choices.get(r.line) ?? { category: "" };
      const { id, fresh } = givenTo(r, choice, categories);
      return {
        occurred_on: r.occurredOn,
        description: r.description,
        amount: r.amount,
        category_id: choice.category,
        subcategory_id: id || null,
        new_subcategory: fresh || null,
        // Instalment 1 of N, or "Lançar a compra inteira": the whole purchase, every month from its date.
        installments: r.installments && (earlier.has(r.line) || r.installmentNumber === 1) ? r.installments : null,
        card_last4: r.cardLast4,
        statement_text: r.statementText || null,
      };
    });
  return { bank, invoiceDueOn, invoiceTotal, invoiceClosedOn, fileName, rows };
}

/** What of the file goes in and what stays out, by its reason. The app does not judge whether they add up to the invoice. */
export function inAndOut(groups: Groups, ticked: Ticked) {
  const out = (rows: Line[]) => rows.filter((r) => !ticked.has(r.line));
  const parts = [
    { rows: [...groups.earlierFound, ...out(groups.duplicates)], one: "já lançada antes", many: "já lançadas antes" },
    { rows: groups.ignored.filter((r) => r.credit), one: "crédito", many: "créditos" },
    { rows: [...out(groups.toLaunch), ...out(groups.earlierMissing), ...groups.ignored.filter((r) => !r.credit)], one: "outra linha", many: "outras linhas" },
  ];
  const why = parts.filter((p) => p.rows.length > 0).map(({ rows, one, many }) => ({ words: counted(rows.length, one, many), amount: tally(rows).amount }));
  return { going: tally(launchable(groups).filter((r) => ticked.has(r.line))), out: parts.reduce((n, p) => n + p.rows.length, 0), why };
}

export const linesWords = (n: number) => counted(n, "linha", "linhas");
/** How many of some lines are ticked: "9 linhas", "8 de 9 linhas". */
export const tickedWords = (rows: Line[], ticked: Ticked) => {
  const on = rows.filter((r) => ticked.has(r.line)).length;
  return on === rows.length ? linesWords(on) : `${on} de ${linesWords(rows.length)}`;
};
/** "falta 1 categoria", in the strip; "Falta a categoria de 1 linha", where it has a place of its own. */
export const lacking = (n: number) => (n === 1 ? "falta 1 categoria" : `faltam ${n} categorias`);
export const lackingLines = (n: number) => `Falta a categoria de ${linesWords(n)}`;
export const alsoWords = (n: number) => (n === 1 ? "Usar também na outra linha desta loja" : `Usar também nas outras ${n} linhas desta loja`);
export const alsoDone = (n: number) => (n === 1 ? "Outra linha desta loja também mudou." : `Outras ${n} linhas desta loja também mudaram.`);

/** What the file says of a category that the app does not have, or that it says none. */
export const fileSays = (row: Line) => (row.category ? `o arquivo diz “${row.category}”` : "o arquivo não diz a categoria");

/** "Banco Ipê · final 3350". */
export const invoiceName = (bank: string, cards: string[]) => [bank, finals(cards)].filter(Boolean).join(" · ");

/** "fechou em 18 e vence em 26 de agosto": both months when they differ, and a year when it is not that of `today`. */
export function invoiceDays(closedOn: string | null, dueOn: string, today: string) {
  const [year, due] = [today.slice(0, 4), `vence em ${longDay(dueOn, today.slice(0, 4))}`];
  if (!closedOn) return due;
  if (closedOn.slice(0, 7) === dueOn.slice(0, 7)) return `fechou em ${Number(closedOn.slice(8))} e ${due}`;
  // Of one year, it is said once, at the end.
  return `fechou em ${longDay(closedOn, closedOn.slice(0, 4) === dueOn.slice(0, 4) ? undefined : year)} e ${due}`;
}

/** Imports by the month in which they are due, the latest first, and so within each; two due on one day stay as they came. */
export function byMonthDue<T extends { invoice_due_on: string }>(imports: T[]) {
  const months = new Map<string, T[]>();
  for (const i of [...imports].sort((a, b) => b.invoice_due_on.localeCompare(a.invoice_due_on))) {
    const month = i.invoice_due_on.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), i]);
  }
  return [...months].map(([month, its]) => ({ month, imports: its }));
}

/** Where the focus goes when one of the lines without a category has got it: to the next of them, else to the first; null when none is left. */
export const nextLacking = (lines: number[], done: number) => {
  const left = lines.filter((l) => l !== done);
  return left.find((l) => lines.indexOf(l) > lines.indexOf(done)) ?? left[0] ?? null;
};

