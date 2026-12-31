import { type Asks, pagesOf } from "./areas.ts";
import { type Category, monthOf, monthRange, periodState, periodWords, readPeriod } from "./finance.ts";
import { COMMITMENTS, LIST, TABS, type View, inView, readAsked } from "./money-views.ts";
import { NO_SUBCATEGORY } from "./subcategories.ts";
import { EXAMPLES } from "./talk.ts";
import { isId } from "./text.ts";
import { readYear as readAnalysisYear } from "./year-analysis.ts";
import { readYear } from "./year-review.ts";

/**
 * What a conversation is about: the page that the person is on, and what is open in it. The browser says only which page and
 * which ids (`whereOf`); the server makes the words, with the names that the person may read (`aboutOf`). They never have an
 * amount, a count, a row of a list, the words of a search, who paid, nor the title of a record, a reminder or a chore.
 * No secrets; tested in talk-about.test.ts.
 */

/** A page, as the browser sends it: its path, and what of its address chooses what is on it. */
export type Where = { path: string; asks: Record<string, string> };

/** The pages that a conversation may be about, and what is sent of the address of each: nothing that a person wrote. */
const PAGES: Record<string, readonly string[]> = {
  [TABS.resumo]: ["mes", "inicio", "fim"],
  [LIST]: ["mes", "inicio", "fim", "visao", "tipo", "categoria", "subcategoria"],
  [TABS.analise]: ["ano"],
  [COMMITMENTS]: [],
  "/lar": ["ver"],
  "/nos": ["ver", "lista", "ano", "viagem", "cidade", "dica", "lugar", "parada"],
  "/registros": ["id", "novo"],
  "/lembretes": [],
  "/trabalho": ["empresa", "id"],
};
const isPage = (path: string) => Object.hasOwn(PAGES, path);

/** What the browser sends of an address, or null for a page that is no subject: Hoje, Conta, Pendências, and a form that is a page of its own. */
export function whereOf(path: string, asks: Asks): Where | null {
  if (!isPage(path)) return null;
  return { path, asks: Object.fromEntries(PAGES[path].map((name) => [name, asks(name).trim()]).filter(([, value]) => value)) };
}

/** What came from a browser, made of nothing but what is known here; null when it is no such thing. */
export function readWhere(given: unknown): Where | null {
  if (!given || typeof given !== "object") return null;
  const { path, asks } = given as { path?: unknown; asks?: unknown };
  if (typeof path !== "string") return null;
  const said = (asks && typeof asks === "object" ? asks : {}) as Record<string, unknown>;
  return whereOf(path, (name) => (Object.hasOwn(said, name) && typeof said[name] === "string" ? (said[name] as string).slice(0, 100) : ""));
}

export type Thing = "trip" | "city" | "tip" | "place" | "company";
/** How the names are read, as the person: null for what is not there, or not theirs to see. */
export type Reads = {
  categories: () => Promise<Category[]>;
  name: (thing: Thing, id: string) => Promise<string | null>;
  /** Whether a record is of the two; false for a private one, and for one that cannot be read. */
  shared: (entry: string) => Promise<boolean>;
  /** The company of a meeting; null when it has none. */
  companyOf: (meeting: string) => Promise<string | null>;
};
/** `words`: as the assistant gets them and the message keeps them; `ideas`: what may be asked from there. */
export type About = { words: string; ideas: string[] };

const NAME = 80;
/** A name that a person gave, in one line and with nothing that could close the brackets it is put in. */
function plainName(name: string) {
  const letters = [...name.replace(/[\s\p{C}]+/gu, " ").replace(/[[\]]/g, "").trim()];
  return letters.length > NAME ? `${letters.slice(0, NAME).join("").trimEnd()}…` : letters.join("");
}

const SPENT = "Gastei 40 no almoço, pix";
const LARGEST = "Quais foram os maiores gastos?";
const OVER = "O que passou do costume?";
const FORESEEN = ["Quanto está previsto sair da conta?", "Quais parcelas vencem neste mês?"];
const EXPIRES = "O que vence primeiro?";

type State = ReturnType<typeof periodState>;
const MONTH: Record<State, string[]> = {
  current: [OVER, "Quanto deve sobrar na conta?", SPENT],
  past: [OVER, LARGEST, "Quanto sobrou na conta?"],
  ahead: FORESEEN,
};

/** What a page is, in words, or null when there is nothing to say of it, or something of it could not be found. */
export async function aboutOf({ path, asks }: Where, today: string, reads: Reads): Promise<About | null> {
  const param = (name: string) => asks[name] ?? "";
  const about = (words: string[], ideas: string[] = EXAMPLES): About => ({ words: words.join(", "), ideas });

  if (path === TABS.resumo) {
    const month = monthRange(monthOf(readPeriod(param, today)) ?? today.slice(0, 7));
    return about(["Finanças", "Resumo", periodWords(month)], MONTH[periodState(month, today)]);
  }
  if (path === LIST) {
    const { category, subcategory } = readAsked(param, param("categoria") ? await reads.categories() : []);
    const period = inView((param("visao") === "meses" ? "meses" : "lista") satisfies View, readPeriod(param, today));
    const filter = category ? [plainName(category.name), ...(subcategory ? [plainName(subcategory.name) || NO_SUBCATEGORY] : [])] : [];
    // Nothing was spent yet in days to come.
    const ahead = periodState(period, today) === "ahead";
    const within = category?.kind === "expense" ? `Com o que gastamos em ${plainName(category.name)}?` : "Quanto gastamos por categoria?";
    return about(["Finanças", "Lançamentos", periodWords(period), ...filter], ahead ? [...(monthOf(period) ? FORESEEN : []), SPENT] : [LARGEST, within, SPENT]);
  }
  if (path === TABS.analise) return about(["Finanças", "Análise", String(readAnalysisYear(param("ano")) ?? today.slice(0, 4))], ["Como foi o ano?"]);
  if (path === COMMITMENTS) return about(["Finanças", "Compromissos"], ["Que assinaturas subiram?", "Quanto ainda falta de parcelas?"]);

  const tab = pagesOf(path, param).find((page) => page.active)?.label ?? "";
  if (path === "/lar") return about(["Casa", tab], tab === "Datas" ? ["Quais são as próximas datas?", EXPIRES] : ["De quem é a vez?", "O que falta comprar?", "Acabou o leite"]);
  if (path === "/nos") return us();

  if (path === "/registros") {
    // The form that "Vencimentos" and a purchase open: something with the day it expires.
    const novo = param("novo");
    if (param("id") && !(isId(param("id")) && (await reads.shared(param("id"))))) return null;
    return about([novo && novo !== "1" && !param("id") ? "Vencimentos" : "Registros"], [EXPIRES]);
  }
  if (path === "/trabalho") {
    // Its company, and never what the meeting is called.
    const [company, meeting] = [param("empresa"), param("id")];
    const name = isId(meeting) ? await reads.companyOf(meeting) : isId(company) ? await reads.name("company", company) : null;
    return about(["Trabalho", ...(name ? [plainName(name)] : [])], ["O que está aberto?", "O que ficou decidido na última reunião?"]);
  }
  return path === "/lembretes" ? about(["Lembretes"], ["Quais lembretes estão abertos?"]) : null;

  /** In the order in which the page itself chooses what to open. */
  async function us() {
    const things: [string, Thing, string, string[]?][] =
      tab === "Lugares"
        ? [["lugar", "place", "Lugares", ["Onde a gente gostou mais?"]]]
        : tab === "Retrospectiva"
          ? []
          : [
              ["viagem", "trip", "Viagens", ["O que falta no checklist?", "Quanto já gastamos com esta viagem?"]],
              ["dica", "tip", "Dicas"],
              ["cidade", "city", "Cidades", ["O que falta fazer aqui?"]],
            ];
    const open = things.find(([name]) => param(name));
    if (open) {
      const [param_, thing, label, ideas] = open;
      const name = isId(param(param_)) ? plainName((await reads.name(thing, param(param_))) ?? "") : "";
      return name ? about(["Nós", label, name], ideas) : null;
    }
    if (tab === "Retrospectiva") return about(["Nós", tab, String(readYear(param("ano"), today))], ["Sorteia um momento"]);
    return about(["Nós", tab], tab === "Lugares" ? ["Onde a gente gostou mais?"] : EXAMPLES);
  }
}

/** The line that goes to the assistant before a message, as that of a quoted one does. */
export const onScreen = (words: string) => `[Na tela: ${words}]`;
