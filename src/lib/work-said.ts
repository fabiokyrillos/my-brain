import { fold } from "./text.ts";
import { addDays, daysBetween, localParts, longDay, weekdayName } from "./time.ts";
import { isDemand, isNamedPerson } from "./vocab.ts";
import { type Company, type CompanySource, type Draft, type Item, type WorkPerson, bare, isCalled, isRole, namesOf, peopleNamed, wordsOf } from "./work.ts";

/**
 * What was said of work, read by code and not by the model alone: whether a name is one of a person, whether a message goes
 * on from what was just spoken of, and the words in which a demand is kept and told. No secrets; tested in work-said.test.ts.
 */

const set = (words: string) => new Set(words.split(" "));

// Who ---------------------------------------------------------------------------------------------------------------

/** Nobody in particular, or many at once. */
const NOBODY = set("alguem ninguem quem ele ela eles elas eu voce voces nos me mim gente todo toda todos todas mundo pessoal equipe time turma galera grupo diretoria gerencia coordenacao chefia lideranca rh ti financeiro comercial juridico marketing setor departamento area empresa firma fornecedor fornecedores clientes");
/** The verbs of asking, saying and having to, in any of their forms, with no accents. */
const SAYING = new RegExp(
  `^(${[
    "(fal|mand|solicit|cobr|pergunt|avis|precis|combin|coment|inform|orient|encomend|determin)(o|a|as|am|amos|ei|aste|ou|aram|ava|avam|ara|arao|aria|ariam|e|em|ar|arem|ando|ado|ada|ados|adas)",
    "(ped|suger|exig|decid)(e|em|es|imos|i|iste|iu|iram|ia|iam|ira|irao|iria|iriam|ir|irem|indo|ido|ida|idos|idas)",
    "pec(o|a|am)",
    "promet(o|e|em|i|eu|eram|ia|iam|er|ido)",
    "dev(o|e|em|ia|iam|eria|eriam)",
    "diz|dizem|digo|diga|digam|disse|disseram|dizia|diziam|dizendo",
    "quer|quero|querem|quis|quiseram|queria|queriam|queira|queiram",
    "tenho|tem|temos|teve|tive|tiveram|tinha|tinham",
    "fico|fica|ficou|fiquei|ficaram",
  ].join("|")})$`,
);

/** Nobody that was named: "pediram", "alguém", "o pessoal", "o RH". */
export function isNobody(said: string) {
  const words = bare(said);
  return !words.some((w) => /\p{L}/u.test(w)) || NOBODY.has(words[0]) || words.some((w) => SAYING.test(w));
}

/** Whether what was said can be the name of a person: only of such a name is somebody new made. */
export const isPersonName = (said: string, companies: Company[] = []) => !isNobody(said) && !isRole(said) && isNamedPerson(bare(said).join(" ")) && !companies.some((c) => isCalled(c, said));

/** The line that says who was made. */
export const newPeople = (names: string[]) => `${names.length === 1 ? "Pessoa nova" : "Pessoas novas"}: ${new Intl.ListFormat("pt-BR").format(names)}.`;

// Of which company --------------------------------------------------------------------------------------------------

const spaced = (said: string) => ` ${wordsOf(said.replace(/-\p{L}+/gu, "")).join(" ")} `;
const BACK = new RegExp(
  ` (${[
    "ele|ela|eles|elas|dele|dela|deles|delas|nele|nela|neles|nelas|la|tambem|tb|tbm|isso|disso|nisso",
    "e mais|mais uma coisa|alem disso|outra coisa|(na|da|a) mesma",
    "(n|d)?(essa|esta|esse|este|aquela|aquele|mesma|mesmo) (reuniao|conversa|empresa|assunto|projeto|pedido|cliente|lugar|coisa)",
  ].join("|")}) `,
);
/** Whether a message goes on from what was just spoken of: it has a word that points back, or begins with "e". */
export const goesOn = (said: string) => BACK.test(spaced(said)) || /^\s*e\s+(?!a[ií](?!\p{L}))/iu.test(said);

const CORRECTS = /^ (ah |ops |opa |desculpa )?(nao (e|era|foi|eram) (?!so )|na verdade |corrig|corrij|errei |me enganei |quis dizer |quero dizer |o certo e |o correto e )/;
/** Whether a message puts right what was just said: "não é mesclar, é juntar". */
export const corrects = (said: string) => {
  const words = spaced(said);
  return CORRECTS.test(words) || (words.split(" ").length <= 8 && (/^ (era|eram) /.test(words) || (/^\s*é\s/i.test(said) && / nao /.test(words))));
};

/** Whether a message tells of something else than what was asked about: its words are those of the summary, and the ones before it had not. */
export function isNewStatement(said: string, before: string, summary: string) {
  const roots = [...new Set(wordsOf(summary).filter((w) => w.length > 3).map((w) => w.slice(0, 5)))];
  const share = (text: string) => roots.filter((r) => wordsOf(text).some((w) => w.startsWith(r))).length / roots.length;
  return roots.length > 0 && share(said) >= 0.5 && share(before) < 0.5;
}

/** Letters as a voice may have been written down: "que versa" for "Kversa". */
const sound = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "").replace(/qu|c(?=[^eih]|$)/g, "k").replace(/ph/g, "f").replace(/h/g, "").replace(/y/g, "i").replace(/w/g, "u").replace(/(.)\1+/g, "$1");
function apart(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, up, j) => [...next, j === 0 ? i : Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))], []);
  return row[b.length];
}
/** Whether a company that the model says was named is in the words of the person: by a word of a name, or by one that sounds as it. */
export function isHeard(company: Company, said: string) {
  const words = wordsOf(said);
  return namesOf(company).some((name) => {
    const parts = bare(name);
    if (parts.some((p) => (p.length > 2 || parts.length === 1) && words.includes(p))) return true;
    const whole = sound(parts.join(""));
    if (whole.length < 5) return false;
    for (let long = 1; long <= parts.length + 1; long++) for (let at = 0; at + long <= words.length; at++) if (apart(sound(words.slice(at, at + long).join("")), whole) <= whole.length / 4) return true;
    return false;
  });
}
/** The companies whose whole name is in a text. */
const writtenIn = (companies: Company[], text: string) => companies.filter((c) => namesOf(c).some((n) => bare(n).length > 0 && ` ${wordsOf(text).join(" ")} `.includes(` ${bare(n).join(" ")} `)));

const PICKS = /^ (a |o |opcao |numero )*(\d|um|uma|dois|duas|tres|primeir[ao]|segund[ao]|terceir[ao]|ultim[ao]|sim|isso|essa|esta|mesma|pode|cria|crie|criar) /;
const OF_NONE = /\b(nenhuma?|sem empresa|particular|freela|freelance|avuls[ao])\b|\bnao (e|eh|foi) (de|da|do) (empresa|trabalho)\b/;

/** What a message is read with: `before`, all that it answers or puts right; `lately`, the last thing that was asked and answered; `page`, the company of the page that it was sent from. */
export type Said = { text: string; before: string; answers: boolean; fixes: boolean; lately: string; page: Company | null };
type Given = { company: Company; from: CompanySource };

/**
 * The company that a message is of, by what the person said: the one that the model gives, only where its words are found,
 * and that of what was just spoken of only when the message goes on from it. `given` null: nothing tells.
 */
export function companyOf(companies: Company[], people: WorkPerson[], model: { company: Company | null; from: CompanySource | null }, said: Said): { given: Given | null; from: CompanySource | null } {
  const as = (company: Company, from: CompanySource) => ({ given: { company, from }, from });
  const { text, before, page } = said;
  if (model.from === "none" && (OF_NONE.test(fold(text)) || (said.answers && /^ (nao|nem|de nada) /.test(spaced(text))))) return { given: null, from: "none" };
  const written = writtenIn(companies, text);
  const { company } = model;
  if (company) {
    const here = isHeard(company, text);
    // What is put right wins over what it was, as an answer does over what was asked about.
    if (here) return as(company, said.answers || said.fixes ? "answer" : "said");
    if (said.answers) {
      const words = wordsOf(text);
      if (PICKS.test(spaced(text)) || people.some((p) => p.company_id === company.id && wordsOf(p.name).some((w) => w.length > 2 && words.includes(w)))) return as(company, "answer");
    }
    if (before && isHeard(company, before)) return as(company, "said");
  } else if (said.answers && written.length === 1) return as(written[0], "answer");
  if (page) return as(page, "talk");
  if (said.answers || !(said.fixes || goesOn(text))) return { given: null, from: null };
  const last = company ? [company] : writtenIn(companies, said.lately);
  return last.length === 1 ? as(last[0], "talk") : { given: null, from: null };
}

/** Whether an entry is a meeting already held: with somebody of a company, it is one of work. What is still to come is an appointment. */
export const isMeetingHeld = (said: string, kind: unknown, day: string, today: string) => / (reuniao|reunioes|reuni|reunimos) /.test(spaced(said)) && (day < today || (day === today && kind !== "appointment"));

// When --------------------------------------------------------------------------------------------------------------

/** "Quarta passada", said on a Thursday, is the Wednesday of the week before, and not yesterday. */
export function dayTold(day: string, said: string, today: string) {
  if (daysBetween(day, today) !== 1) return day;
  const name = fold(weekdayName(day)).split("-")[0];
  return new RegExp(` ${name} (feira )?(passad[ao]|da semana passada) `).test(` ${wordsOf(said).join(" ")} `) ? addDays(day, -7) : day;
}

// The words of a demand ---------------------------------------------------------------------------------------------

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** The same letters with no accent, each in its place. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const TO_DO = /^(\p{L}+[aei]r|ir|por|[a-z]*(?:re|pro|com|ex|dis|im|su|o)por)(?![\p{L}\p{N}])/u;
/** What comes before what is to be done: "ia", "fiquei de", "ela pediu pra eu". */
const BEFORE = [
  /^(e|ai|entao) /,
  /^((eu|ele|ela|eles|elas|a gente|nos) )?(ia|iria|iam|iriam|iamos|vou|vai|vao|vamos) /,
  /^((eu|ele|ela|eles|elas|a gente|nos) )?(me )?(fiquei|ficou|ficaram|ficamos|combinei|combinamos|prometi|prometeu|prometeram|comprometi|tenho|tem|temos|tinha|preciso|precisa|precisamos|devo|devemos) (me )?(de |que |a )?/,
  /^((o|a|os|as) )?(\p{L}+ )?(me |nos )?(pediu|pediram|pede|pedem|mandou|mandaram|quer|querem|solicitou|solicitaram|falou|falaram|disse|disseram) (pra mim |para mim )?((pra|para|que) )?((eu|a gente|nos) )?/u,
];
/** What was asked or promised, from what is to be done on: "ia mesclar os relatórios" → "Mesclar os relatórios". What does not come to a verb is left as it was, and no full stop is kept. */
export function toDo(summary: string) {
  const said = summary.normalize("NFC").trim().replace(/(?<!\.)\.$/, "");
  let at = 0;
  for (let cut = true; cut && !TO_DO.test(plain(said).slice(at)); ) {
    cut = false;
    for (const lead of BEFORE) {
      const found = plain(said).slice(at).match(lead);
      if (found) [at, cut] = [at + found[0].length, true];
    }
  }
  return upper(TO_DO.test(plain(said).slice(at)) ? said.slice(at) : said);
}

/**
 * Somebody else's promise ("ele ia mandar os números"), as a note that says whose it is; null when it may be of the one who
 * speaks. `there`: who else was there; `known`: the names that may be said in the place of "ele".
 */
export function othersPromise(summary: string, said: string, there: string[], known: string[] = there): string | null {
  const what = toDo(summary);
  const verb = plain(what).match(TO_DO)?.[1];
  if (!verb) return null;
  const all = `${said}\n${summary}`.normalize("NFC");
  const names = new Map(known.flatMap((name) => (wordsOf(name).length > 0 ? [[wordsOf(name)[0], name], [wordsOf(name).join(" "), name]] : [])));
  const who = ["ele", "ela", "eles", "elas", ...names.keys()].sort((x, y) => y.length - x.length).join("|");
  // "Reunião com a Marina ia mandar…" does not say that it was her.
  const found = plain(all).match(new RegExp(`(?<!\\p{L})(?<!com (?:[oa] )?)(${who}) ((?:nao )?(?:ia|iria|iam|iriam|vai|vao|ficou de|ficaram de|prometeu|prometeram|disse que (?:ia|vai)|disseram que (?:iam|vao))(?: me| nos)?) ${verb}(?!\\p{L})`, "u"));
  if (!found) return null;
  const at = found.index! + found[1].length + 1;
  const whose = names.get(found[1]) ?? (there.length === 1 && /^el[ae]$/.test(found[1]) ? there[0] : upper(found[1]));
  return `${whose} ${all.slice(at, at + found[2].length).toLowerCase()} ${lower(what)}`.slice(0, 300);
}

/** What the assistant understood of a meeting, put in these words, for the form that shows it: who asked is kept only when it may be somebody. */
export function inOurWords(drafts: Draft[], text: string, there: string[], known: { companies: Company[]; people: WorkPerson[]; company: string | null }): Draft[] {
  return drafts.map((d) => {
    const others = d.kind === "commitment" ? othersPromise(d.summary, text, there, [...there, ...known.people.map((p) => p.name), ...(isPersonName(d.asker, known.companies) ? [d.asker] : [])]) : null;
    if (others) return { kind: "note", summary: others, asker: "", due: "" };
    const somebody = !isNobody(d.asker) && (peopleNamed(known.people, known.companies, d.asker, known.company).length > 0 || isPersonName(d.asker, known.companies));
    return { ...d, summary: isDemand(d.kind) ? toDo(d.summary) : d.summary, asker: somebody ? d.asker : "" };
  });
}

/** Within a sentence: a verb, or the little word that begins it, loses its capital; a name keeps it. */
const within = (s: string) => (TO_DO.test(plain(s)) || /^(os?|as?|uma?) /i.test(s) ? lower(s) : s);
/** One thing, as it is told in a reply: "Marina pediu: revisar os custos". */
export function itemLine(item: { kind: string; summary: string; asker: string | null }) {
  const lead = item.kind === "request" ? (item.asker ? `${item.asker} pediu` : "Pediram") : item.kind === "commitment" ? "Você prometeu" : item.kind === "decision" ? "Decidido" : "Anotado";
  return `${lead}: ${within(item.summary)}`;
}

/** "da Marina", as the person said it; "de Marina" when they did not. */
export function ofPerson(name: string, said: string) {
  const article = ` ${wordsOf(said).join(" ")} `.match(new RegExp(` (?:d|n|pel)?([oa]) ${wordsOf(name)[0]} `))?.[1];
  return `d${article ?? "e"} ${name}`;
}
export const noneOpen = (name: string, said: string) => `Nenhum pedido aberto ${ofPerson(name, said)}.`;

/** What was promised in each meeting, a line for each: "Na reunião de 30 de dezembro, você prometeu: mesclar os relatórios." */
export function promisedLines<T extends Pick<Item, "summary" | "raw_text" | "meeting_id" | "meeting_at" | "due_on">>(items: T[], due: (day: string) => string, today: string, timeZone: string) {
  const meetings = [...new Set(items.map((i) => i.meeting_id))];
  return meetings.map((id) => {
    const of = items.filter((i) => i.meeting_id === id);
    const at = of[0].meeting_at;
    const what = of.map((i) => within(i.summary?.trim() || i.raw_text.trim().slice(0, 200)) + (i.due_on ? `, até ${due(i.due_on)}` : ""));
    return `${at ? `Na reunião de ${longDay(localParts(at, timeZone).date, today.slice(0, 4))}, você` : "Você"} prometeu: ${what.join("; ")}.`;
  });
}
