/**
 * Household answers (ADR-195) — which questions are worth asking Casa about.
 *
 * Two gates, both deterministic and free, in front of the one paid step (the
 * planner call):
 *
 * 1. `mayConcernHousehold` — read from the question alone, before anything is
 *    fetched. It is loose on purpose: it only decides whether the vocabulary
 *    (one small RPC) is worth reading.
 * 2. `concernsHousehold` — read again once the owner's chore titles are known.
 *    "quem limpou o cooktop?" passes because "cooktop" is a word of a chore the
 *    owner has; "quem é a Marina?" does not, although both start with "quem".
 *
 * A question that passes neither costs nothing and changes nothing: the chat
 * answers exactly as it did before this slice.
 *
 * The error costs are asymmetric, which is why the gates lean open. A false
 * pass costs one cheap planner call that answers `none`. A false refusal makes
 * the chat say "não encontrei" about an expense the owner did record.
 */

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Money: spending, paying, receiving, prices, instalments. Matched on accent-folded text. */
const FINANCE = [
  /\bgast(o|a|os|as|ei|ou|amos|aram|ar|ando)\b/u,
  /\bpag(o|a|os|as|uei|ou|amos|aram|ar|ando|amento|amentos)\b/u,
  /\bcust(o|a|os|ou|aram|ar)\b/u,
  /\bdespesas?\b/u,
  /\breceitas? (do|da|de|no|na|em|este|esse|mensal|total)\b/u,
  /\b(recebi|recebeu|recebemos|ganhei|ganhou|ganhamos)\b/u,
  /\bsalarios?\b/u,
  /\bparcel(a|as|ei|ou|ado|ada|amento)\b/u,
  /\bfaturas?\b/u,
  /\bcart(ao|oes)\b/u,
  /\bcompr(a|as|ei|ou|amos|aram)\b/u,
  /\bprecos?\b/u,
  /\bquanto (foi|custou|custa|paguei|pagamos|gastei|gastamos|recebi|falta|ainda|saiu|deu|ficou)\b/u,
  /\bfalta(m)? pagar\b/u,
  /\bfinanc(as|eiro|eira|iamento)\b/u,
  // ADR-199: asking for something to be recorded, with a figure in the message.
  /\b(lanc(a|ar|e|ei|ou)|registr(a|ar|e|ei|ou)|anot(a|ar|e|ei|ou))\b.*\d/u,
  /r\$/u,
  /\b(spent|spend|spending|paid|pay|cost|costs|expense|expenses|income|earned|salary|bought|price|installments?|instalments?)\b/u,
  /\bhow much\b/u,
];

/** House chores, by verb or by name. */
const CHORES = [
  /\b(limp(ei|ou|amos|aram|ar|eza|o|a)|lav(ei|ou|amos|aram|ar)|troc(ou|amos|aram|ar)|troquei|faxina|arrum(ei|ou|ar))\b/u,
  /\btarefas? (da|de|em) casa\b/u,
  /\btarefas? domesticas?\b/u,
  /\borganizacao da casa\b/u,
  /\b(cleaned|clean|washed|wash|chores?|housework)\b/u,
];

/** Only enough to justify reading the vocabulary; never enough on its own. */
const LOOSE_ONLY = [/\bquem\b/u, /\bwho\b/u, /\bultima vez\b/u, /\blast time\b/u, /\bquando foi\b/u];

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/** Gate 1: is the vocabulary worth reading for this question? */
export function mayConcernHousehold(question: string): boolean {
  const text = fold(question);
  return matchesAny(text, FINANCE) || matchesAny(text, CHORES) || matchesAny(text, LOOSE_ONLY);
}

/** Words of a chore title that identify it. Verbs every chore shares are not identity. */
const TITLE_STOPWORDS: ReadonlySet<string> = new Set([
  "limpar", "lavar", "trocar", "atualizar", "arrumar", "fazer", "para", "com", "sem", "dos", "das", "the", "and",
]);

function titleWords(title: string): string[] {
  return fold(title)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 4 && !TITLE_STOPWORDS.has(word));
}

/** Does the text name one of these chores by a word that identifies it? */
export function mentionsChoreTitle(text: string, choreTitles: readonly string[]): boolean {
  const words = new Set(fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  return choreTitles.some((title) => titleWords(title).some((word) => words.has(word)));
}

/** Gate 2: with the owner's chore titles in hand, is the planner worth calling? */
export function concernsHousehold(question: string, choreTitles: readonly string[]): boolean {
  const text = fold(question);
  if (matchesAny(text, FINANCE) || matchesAny(text, CHORES)) return true;
  const words = new Set(text.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  return choreTitles.some((title) => titleWords(title).some((word) => words.has(word)));
}
