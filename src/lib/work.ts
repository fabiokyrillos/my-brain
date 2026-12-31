import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "./house.ts";
import { counted, fold, isId } from "./text.ts";
import { escapeLike } from "./finance.ts";
import { daysBetween, isDate, localParts, longDay, relativeDay, shortDay, weekdayName } from "./time.ts";
import { type Kind, isDemand, oneOf } from "./vocab.ts";

/**
 * Work: the companies of a member, the people of each, the meetings and what was asked or promised ("demands"). Its reads,
 * its words, and how a company or a person is found by what was said. Every count of what is open comes from `work_items`
 * and `work_overview`. All of it is of its owner alone. No secrets; tested in work.test.ts.
 */

type Db = SupabaseClient;

export type Company = { id: string; name: string; aliases: string[]; ended_on: string | null };
/** A person of the member. `relation`: what they are in the company. */
export type WorkPerson = { id: string; name: string; relation: string | null; company_id: string | null };
export type Item = {
  id: string;
  kind: Kind;
  summary: string | null;
  raw_text: string;
  occurred_at: string;
  company_id: string | null;
  company: string | null;
  asked_by: string | null;
  asker: string | null;
  due_on: string | null;
  done_at: string | null;
  meeting_id: string | null;
  meeting: string | null;
  meeting_at: string | null;
  /** How many there are in all, whatever the limit. */
  found: number;
};
/** `company_id` null: what has no company. */
export type Overview = { company_id: string | null; company: string | null; ended_on: string | null; open: number; late: number; today: number; soon: number; last_meeting: string | null };

export const WORK = "/trabalho";
export const NAME_MAX = 80;
export const ALIASES_MAX = 10;
export const ITEMS_MAX = 30;
/** How many of "Feitas" are seen at a time, and of the meetings. */
export const PAGE = 30;
/** The most that one read brings, and that a search shows. */
export const MOST = 200;
export const FOUND = 50;

// Addresses ----------------------------------------------------------------------------------------------------------

/** In an address, what is of no company. */
export const LOOSE = "sem";
export const VIEWS = { abertas: "Abertas", reunioes: "Reuniões", feitas: "Feitas" } as const;
export type View = keyof typeof VIEWS;
/** What the page is asked for. `many`: how many rows of a long list. */
export type Place = { company: string | null; view: View; person: string | null; q: string; many: number };

/** The address of the page as asked: what is as it begins is not in it. */
export function workHref({ company, view = "abertas", person, q, many = PAGE }: Partial<Place>) {
  const said = Object.entries({ empresa: company, visao: view === "abertas" ? null : view, pessoa: person, q, linhas: many === PAGE ? null : String(many) }).filter((e): e is [string, string] => Boolean(e[1]));
  return said.length > 0 ? `${WORK}?${new URLSearchParams(said)}` : WORK;
}
/** What an address asks for. */
export function placeOf(param: (name: string) => string): Place {
  const company = param("empresa");
  const many = Number(param("linhas"));
  return {
    company: company === LOOSE || isId(company) ? company : null,
    view: oneOf(Object.keys(VIEWS) as View[], param("visao")) ?? "abertas",
    person: isId(param("pessoa")) ? param("pessoa") : null,
    q: param("q"),
    many: Number.isInteger(many) && many > PAGE && many <= MOST ? many : PAGE,
  };
}
export const meetingHref = (id: string) => `${WORK}?id=${id}`;
export const COMPANIES = `${WORK}/empresas`;
/** The form of a meeting, with the company that the page is of. */
export const noteHref = (company: string | null) => `${WORK}?novo=1${company && company !== LOOSE ? `&empresa=${company}` : ""}`;

export { isDemand };
/** The kinds of what may come out of a meeting. */
export const ITEM_KINDS = ["request", "commitment", "decision", "note", "idea", "fact"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

// Reads -------------------------------------------------------------------------------------------------------------

/** Those the member works for first, then those that ended; each by its name. */
export const readCompanies = (db: Db) =>
  rows<Company>(db.from("companies").select("id, name, aliases, ended_on").order("ended_on", { nullsFirst: true }).order("name").limit(100), "companies");

/** The people of the member's companies, each by its name. */
export const readWorkPeople = (db: Db) =>
  rows<WorkPerson>(db.from("people").select("id, name, relation, company_id").not("company_id", "is", null).order("name").order("id").limit(200), "people of the companies");

export type Asked = Partial<{ company: string | null; person: string | null; status: "open" | "done" | "all"; kind: string | null; meeting: string | null; from: string | null; to: string | null; query: string | null; embedding: string | null; limit: number }>;
/** One read for every list and search of work. */
export const readItems = async (db: Db, asked: Asked) =>
  (
    await rows<Item>(
      db.rpc("work_items", {
        p_company: asked.company ?? null,
        p_person: asked.person ?? null,
        p_status: asked.status ?? "all",
        p_kind: asked.kind ?? null,
        p_meeting: asked.meeting ?? null,
        p_from: asked.from ?? null,
        p_to: asked.to ?? null,
        p_query: asked.query ?? null,
        p_embedding: asked.embedding ?? null,
        p_limit: asked.limit ?? PAGE,
      }),
      "work_items",
    )
  ).map((item) => ({ ...item, found: Number(item.found) }));

/** What a plain read brings of a record of work, for what `work_items` has no question for. */
const COLUMNS = "id, kind, summary, raw_text, occurred_at, company_id, asked_by, due_on, done_at, meeting_id, companies(name), asker:people!entries_asked_by(name)";
type Plain = Omit<Item, "company" | "asker" | "meeting" | "meeting_at" | "found"> & { companies: { name: string } | null; asker: { name: string } | null };
const asItems = (all: Plain[], found = all.length): Item[] => all.map(({ companies, asker, ...e }) => ({ ...e, company: companies?.name ?? null, asker: asker?.name ?? null, meeting: null, meeting_at: null, found }));

/** What the member was asked or promised and did since an instant, the latest first. */
export const readDone = async (db: Db, userId: string, since: string) =>
  asItems(
    await rows<Plain>(
      db.from("entries").select(COLUMNS).eq("owner_id", userId).in("kind", ["request", "commitment"]).or("area.eq.work,company_id.not.is.null").gte("done_at", since).order("done_at", { ascending: false }).limit(MOST),
      "demands done",
    ),
  );

/** What is of work and of no company, in the order of `work_items`. `userId`: a record of the household may be of the other. */
export async function readLoose(db: Db, userId: string, asked: { status: "open" | "done"; limit: number } | { kind: "meeting"; limit: number }): Promise<Item[]> {
  let query = db.from("entries").select(COLUMNS, { count: "exact" }).eq("owner_id", userId).eq("area", "work").is("company_id", null);
  if ("kind" in asked) query = query.eq("kind", asked.kind);
  else {
    query = query.in("kind", ["request", "commitment"]);
    query = asked.status === "open" ? query.is("done_at", null).order("due_on", { nullsFirst: false }) : query.not("done_at", "is", null).order("done_at", { ascending: false });
  }
  const { data, count, error } = await query.order("occurred_at", { ascending: false }).order("id").limit(asked.limit);
  if (error) throw new Error("could not read what is of no company");
  return asItems(data as unknown as Plain[], count ?? data.length);
}

/** What a search finds in all of work, or in one company (`sem`: in what has none): what has its words, the closest first, then what holds its letters while a word is being typed. */
export async function searchWork(db: Db, userId: string, q: string, company: string | null): Promise<Item[]> {
  const part = JSON.stringify(`%${escapeLike(q)}%`);
  const holding = db.from("entries").select(COLUMNS).eq("owner_id", userId).or("area.eq.work,company_id.not.is.null").or(`summary.ilike.${part},raw_text.ilike.${part}`).order("occurred_at", { ascending: false }).limit(FOUND);
  const [found, held] = await Promise.all([
    readItems(db, { query: q, company: company === LOOSE ? null : company, limit: FOUND }),
    rows<Plain>(company === LOOSE ? holding.is("company_id", null) : company ? holding.eq("company_id", company) : holding, "records of work with these letters"),
  ]);
  const words = company === LOOSE ? found.filter((i) => !i.company_id) : found;
  return [...words, ...asItems(held).filter((h) => !words.some((w) => w.id === h.id))].slice(0, FOUND);
}

/** What came out of each of these meetings, by its kind. */
export async function readOutcomes(db: Db, meetings: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>(meetings.map((id) => [id, []]));
  if (meetings.length === 0) return out;
  for (const item of await rows<{ meeting_id: string; kind: string }>(db.from("entries").select("meeting_id, kind").in("meeting_id", meetings).limit(1000), "what came out of the meetings")) out.get(item.meeting_id)?.push(item.kind);
  return out;
}

export const readOverview = (db: Db, today: string) => rows<Overview>(db.rpc("work_overview", { p_today: today }), "work_overview");

// Finding what was named ---------------------------------------------------------------------------------------------

export const wordsOf = (said: string) => fold(said).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** The little words before a name or a role: "a Marina", "meu gerente", "na Náutica". */
const LITTLE = new Set("o a os as um uma meu minha meus minhas nosso nossa nossos nossas seu sua do da dos das de no na nos nas la com para pra pelo pela".split(" "));
export const bare = (said: string) => {
  const words = wordsOf(said);
  const from = words.findIndex((w) => !LITTLE.has(w));
  return from < 0 ? words : words.slice(from);
};
/** Whether every word said is a whole word of the name: "rosa" is no "Rosana". */
const inName = (name: string, words: string[]) => words.length > 0 && words.every((w) => wordsOf(name).includes(w));
const same = (a: string, b: string) => wordsOf(a).join(" ") === wordsOf(b).join(" ");

export const namesOf = (c: Company) => [c.name, ...c.aliases];
/** Whether a company has the name that was said, whole: "a Náutica", "nautica". */
export const isCalled = (c: Company, said: string) => namesOf(c).some((n) => same(n, said) || bare(n).join(" ") === bare(said).join(" "));
/** The companies that were meant: by the name or another name, whole, or else by some of its words. */
export function companiesNamed(companies: Company[], said: string): Company[] {
  const whole = companies.filter((c) => isCalled(c, said));
  return whole.length > 0 ? whole : companies.filter((c) => namesOf(c).some((n) => inName(n, bare(said))));
}

/** One stem for "coordenadora" and "coordenador", "chefa" and "chefe", "sócia" and "sócio". */
const stem = (word: string) => word.replace(/ora$/, "or").replace(/[aoe]$/, "");
const ROLES = new Set(
  "gerente chefe chefia coordenador diretor supervisor lider encarregado socio patrao patroa presidente superintendente gestor head analista assistente secretario colega cliente estagiario consultor engenheiro advogado contador dono time equipe rh"
    .split(" ")
    .map(stem),
);
const SMALL_IN_ROLE = new Set("de do da dos das e".split(" "));
const stems = (said: string) => bare(said).filter((w) => !SMALL_IN_ROLE.has(w)).map(stem);
/** Whether what was said is what somebody is, and no name: "meu gerente", "a coordenadora de TI". */
export const isRole = (said: string) => ROLES.has(stems(said)[0] ?? "");

/** A person in a question, told apart from another of the same name: "Marina, gerente, Náutica". */
export const personLabel = (p: WorkPerson, companies: Company[]) => [p.name, p.relation, companies.find((c) => c.id === p.company_id)?.name].filter(Boolean).join(", ");

/** The people that were meant, by a name or by what they are. `company`: where one of them is of it, only those of it are left. */
export function peopleNamed(people: WorkPerson[], companies: Company[], said: string, company: string | null = null): WorkPerson[] {
  const chosen = people.filter((p) => same(personLabel(p, companies), said));
  if (chosen.length > 0) return chosen;
  const asked = stems(said);
  const role = isRole(said);
  const found = people.filter((p) => (role ? Boolean(p.relation) && asked.every((w) => stems(p.relation!).includes(w)) : inName(p.name, bare(said))));
  const of = company ? found.filter((p) => p.company_id === company) : [];
  // What somebody is, is only of the company in question; a name may be of anybody.
  return of.length > 0 || (role && company) ? of : found;
}

/** Where the name of the company came from: `said` in the message, `talk` (the page, or what was just spoken of), `answer` (chosen by the person after being asked), `none` (they said that it is of no company). */
export const SOURCES = ["said", "talk", "answer", "none"] as const;
export type CompanySource = (typeof SOURCES)[number];
export type Decided = { company: Company | null; by: "said" | "person" | "talk" | "only" | "none" } | { ask: Company[] };

/**
 * Of which company something is, in this order: the one named, that of the people named, that of the page or of what was
 * just spoken of, the only one there is. What was said wins over the page; when two things that were said disagree, or
 * nothing tells, the person is asked, and never the subject.
 */
export function decide(companies: Company[], given: { company: Company; from: CompanySource } | null, from: CompanySource | null, people: WorkPerson[]): Decided {
  if (from === "none") return { company: null, by: "none" };
  if (given?.from === "answer") return { company: given.company, by: "said" };
  const of = [...new Set(people.flatMap((p) => p.company_id ?? []))].flatMap((id) => companies.find((c) => c.id === id) ?? []);
  if (given?.from === "said") {
    const others = of.filter((c) => c.id !== given.company.id);
    return others.length > 0 ? { ask: [given.company, ...others] } : { company: given.company, by: "said" };
  }
  if (of.length > 1) return { ask: of };
  if (of.length === 1) return { company: of[0], by: "person" };
  if (given) return { company: given.company, by: "talk" };
  const active = companies.filter((c) => !c.ended_on);
  if (active.length === 1) return { company: active[0], by: "only" };
  return active.length === 0 ? { company: null, by: "none" } : { ask: active };
}

/** What a company is called, as it is kept: in one line. Null when nothing is left of it. */
export const cleanName = (said: string) => said.replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim() || null;
/** The other names, as they are kept: none twice, nor the name itself. */
export function cleanAliases(said: string[], name: string): string[] {
  const kept: string[] = [];
  for (const one of said) {
    const alias = cleanName(one);
    if (alias && !same(alias, name) && !kept.some((k) => same(k, alias))) kept.push(alias);
  }
  return kept.slice(0, ALIASES_MAX);
}

// What a form or the assistant says of a record ----------------------------------------------------------------------

/** One thing told in a meeting, as it is shown to be corrected: who asked is still a name, or what they are. */
export type Draft = { kind: ItemKind; summary: string; asker: string; due: string };
/** What the assistant understood, checked: what is no item is left out, and only a demand has a day. */
export function draftsOf(said: unknown): Draft[] {
  const list = Array.isArray(said) ? (said as Partial<Record<keyof Draft, unknown>>[]) : [];
  const words = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, most) : "");
  return list
    .flatMap((i) => {
      const [kind, summary] = [oneOf(ITEM_KINDS, i?.kind), words(i?.summary, 300)];
      return kind && summary ? [{ kind, summary, asker: words(i.asker, NAME_MAX), due: isDemand(kind) && isDate(words(i.due, 10)) ? words(i.due, 10) : "" }] : [];
    })
    .slice(0, ITEMS_MAX);
}

type AtWork = { area: string | null; kind: string; visibility: string };
/** Whether a record may be of a company, be asked by somebody and be of a meeting: it is of work, and of the member alone. */
export const isOfWork = (r: AtWork) => r.area === "work" && r.visibility === "private";
/** What of work is lost when a record is saved as `next`, in one sentence; null when nothing is. */
export function whatGoes(was: { company: boolean; asker: boolean; meeting: boolean; due: boolean; done: boolean }, next: AtWork): string | null {
  const listed = (all: (string | false)[]) => new Intl.ListFormat("pt-BR").format(all.filter((x): x is string => Boolean(x)));
  const timed = [was.due && "o dia", was.done && "a marca de feita"];
  if (!isOfWork(next)) {
    const gone = listed([was.company && "a empresa", was.asker && "quem pediu", was.meeting && "a reunião", was.due && "o dia", was.done && !isDemand(next.kind) && "a marca de feita"]);
    const why = next.visibility === "private" ? "Fora da área Trabalho" : "Só você vê o que é de trabalho. Como “Nosso”";
    return gone ? `${why}, este registro perde ${gone}.` : null;
  }
  const gone = isDemand(next.kind) ? "" : listed([was.asker && "quem pediu", ...timed]);
  return gone ? `Só um pedido ou um compromisso tem isso: este registro perde ${gone}.` : null;
}

// Words --------------------------------------------------------------------------------------------------------------

/** What names it in a list: its sentence, or the beginning of its text. */
export const itemTitle = (item: Pick<Item, "summary" | "raw_text">) => item.summary?.trim() || item.raw_text.trim().slice(0, 200);

/** Under a title: who asked and of which company. "Marina · Náutica", "Você prometeu · Aço Norte". `one`: the page is of one company, whose name stands over it. */
export const askedWords = (item: Pick<Item, "kind" | "asker" | "company">, one = false) =>
  [item.kind === "commitment" ? "Você prometeu" : item.asker, one ? null : (item.company ?? "Sem empresa")].filter(Boolean).join(" · ");

/** The day by which it is due, at the right of its row: "há 2 dias", "hoje", "amanhã", "sex, 8 jan". */
export function dueShort(due: string, today: string) {
  const ahead = daysBetween(today, due);
  // The next January is no question in December.
  return ahead <= 1 ? relativeDay(due, today) : `${weekdayName(due).slice(0, 3)}, ${shortDay(due, ahead < 300 ? undefined : today.slice(0, 4))}`;
}
/** The same in a sentence, for who cannot see the row: "até 2 de janeiro, amanhã". */
export const dueLong = (due: string, today: string) => `até ${longDay(due, today.slice(0, 4))}, ${relativeDay(due, today)}`;

/** The parts of "Abertas", each with something in it; the rows stay in the order they came in, by their day. */
export function openGroups<T extends Pick<Item, "due_on">>(items: T[], today: string) {
  const part = (key: string, name: string, of: (due: string | null) => boolean) => ({ key, name, items: items.filter((item) => of(item.due_on)) });
  return [
    part("late", "Atrasadas", (due) => due !== null && due < today),
    part("today", "Hoje", (due) => due === today),
    part("next", "Próximas", (due) => due !== null && due > today),
    part("none", "Sem data", (due) => due === null),
  ].filter((group) => group.items.length > 0);
}

export const openWords = (n: number) => counted(n, "aberta", "abertas");
export const demandsOpen = (n: number) => counted(n, "demanda aberta", "demandas abertas");

/** The one line of a company's card: what is late, else what is for today, else its last meeting. */
export function cardLine(o: Overview, today: string, timeZone: string): { late: boolean; text: string } {
  if (o.late > 0) return { late: true, text: counted(o.late, "atrasada", "atrasadas") };
  if (o.today > 0) return { late: false, text: `${o.today} para hoje` };
  if (!o.last_meeting) return { late: false, text: "Nenhuma reunião ainda" };
  const day = localParts(o.last_meeting, timeZone).date;
  const near = Math.abs(daysBetween(today, day)) <= 1 ? relativeDay(day, today) : shortDay(day, today.slice(0, 4));
  return { late: false, text: `Reunião ${near}` };
}

/** What came out of a meeting: "2 demandas · 1 decisão". */
export function cameOut(kinds: string[]) {
  const demands = kinds.filter(isDemand).length;
  const decisions = kinds.filter((k) => k === "decision").length;
  const others = kinds.length - demands - decisions;
  const said = [demands > 0 && counted(demands, "demanda", "demandas"), decisions > 0 && counted(decisions, "decisão", "decisões"), others > 0 && counted(others, "anotação", "anotações")].filter(Boolean);
  return said.join(" · ") || "Só o que você contou";
}

/** The parts of the page of a meeting, each with something in it. */
export function meetingParts<T extends Pick<Item, "kind">>(items: T[]) {
  const part = (name: string, of: (kind: string) => boolean) => ({ name, items: items.filter((item) => of(item.kind)) });
  return [
    part("O que me pediram", (k) => k === "request"),
    part("O que prometi", (k) => k === "commitment"),
    part("O que decidimos", (k) => k === "decision"),
    part("Outras anotações", (k) => !isDemand(k) && k !== "decision"),
  ].filter((p) => p.items.length > 0);
}

/** "Dezembro", and "Dezembro de 2025" when the year is not that of `today`. */
const monthTitle = (date: string, today: string) => {
  const month = longDay(date).split(" de ")[1];
  return `${month[0].toUpperCase()}${month.slice(1)}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${date.slice(0, 4)}`}`;
};
/** The meetings in their months, in the order they came in. */
export function byMonth<T extends Pick<Item, "occurred_at">>(meetings: T[], today: string, timeZone: string) {
  const months: { key: string; name: string; items: T[] }[] = [];
  for (const meeting of meetings) {
    const { date } = localParts(meeting.occurred_at, timeZone);
    const key = date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, name: monthTitle(date, today), items: [] });
    months.at(-1)?.items.push(meeting);
  }
  return months;
}

/** What is said before a company is deleted: how many records lose its name, and that none goes. */
export const losesName = (n: number) => (n === 0 ? "Nenhum registro é dela." : `${counted(n, "registro perde", "registros perdem")} o nome da empresa. Nenhum é apagado.`);
