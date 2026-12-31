import { fullDay } from "./expiries.ts";
import { localParts } from "./time.ts";

// What a member takes out of here ("Exportar meus dados"): the answer of `export_data` read as text, a piece at a time,
// never as numbers of the language, so that each is written as it came; the sheets made of it; and the words of the page
// and of the file. No secrets, and nothing of what is read is logged. Tested in export.test.ts.

/** The page, and the address of the file under it. */
export const EXPORT = "/mais/exportar";
export const EXPORT_FILE = `${EXPORT}/arquivo`;
/** What the reminder to take the copy again is called. */
export const EXPORT_REMINDER = "Exportar os dados do My Brain";
/** The page after a file that could not be made. */
export const EXPORT_FAILED = `${EXPORT}?falhou=1`;

/** Whether an answer of the assistant says where the copy is taken, in the words that its rules give. */
export const saysExport = (reply: string) => /Exportar meus dados/i.test(reply);

/** By the day of the member's zone. */
export const fileName = (now: Date, timeZone: string) => `my-brain-${localParts(now, timeZone).date}.zip`;

// The answer, as text ------------------------------------------------------------------------------------------------

const [QUOTE, BACKSLASH, COMMA, COLON, OPEN_LIST, CLOSE_LIST, OPEN, CLOSE, SPACE] = [...'"\\,:[]{} '].map((c) => c.charCodeAt(0));

/** Takes a JSON in pieces cut anywhere and gives it back with a line for each thing, touching nothing else. */
export function indenter() {
  let depth = 0;
  let [inText, escaped, opened] = [false, false, false];
  const line = () => `\n${"  ".repeat(depth)}`;
  return (text: string) => {
    let out = "";
    let from = 0;
    /** What was read and not written yet, up to `to`; the next begins at `next`. */
    const upTo = (to: number, next = to) => {
      out += text.slice(from, to);
      from = next;
    };
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (inText) {
        if (escaped) escaped = false;
        else if (c === BACKSLASH) escaped = true;
        else if (c === QUOTE) inText = false;
        continue;
      }
      if (c <= SPACE) {
        upTo(i, i + 1);
        continue;
      }
      const closes = c === CLOSE || c === CLOSE_LIST;
      if (closes) depth--;
      // An empty object or list stays in one line.
      if (closes !== opened) {
        upTo(i);
        out += line();
      }
      opened = c === OPEN || c === OPEN_LIST;
      if (opened) depth++;
      else if (c === QUOTE) inText = true;
      else if (c === COMMA || c === COLON) {
        upTo(i + 1);
        out += c === COMMA ? line() : " ";
      }
    }
    upTo(text.length);
    return out;
  };
}

/**
 * Takes the answer in pieces cut anywhere, and tells of each row, as its text, with the name of its table: what is three
 * levels in, `{ "tables": { "<table>": [ { row } ] } }`. `whole`: whether what was opened was closed.
 */
export function rowReader(tell: (table: string, row: string) => void) {
  let depth = 0;
  let [inText, escaped, begun] = [false, false, false];
  let [section, table, word, held] = ["", "", "", ""];
  const read = (text: string) => {
    // Where the row or the word under way goes on in this piece.
    let from = 0;
    const end = (to: number) => {
      const all = held + text.slice(from, to);
      held = "";
      return all;
    };
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (inText) {
        if (escaped) escaped = false;
        else if (c === BACKSLASH) escaped = true;
        else if (c === QUOTE) {
          inText = false;
          if (depth <= 2) word = JSON.parse(end(i + 1));
        }
        continue;
      }
      if (c === QUOTE) {
        inText = true;
        if (depth <= 2) from = i;
      } else if (c === OPEN || c === OPEN_LIST) {
        begun = true;
        if (depth === 1) section = word;
        else if (depth === 2) table = word;
        else if (depth === 3) from = i;
        depth++;
      } else if (c === CLOSE || c === CLOSE_LIST) {
        depth--;
        if (depth === 3 && section === "tables") tell(table, end(i + 1));
      }
    }
    if (depth > 3 || (inText && depth <= 2)) held += text.slice(from);
  };
  return { read, whole: () => begun && depth === 0 };
}

/** Where the value that begins at `i` ends. */
function endOf(text: string, i: number) {
  const c = text.charCodeAt(i);
  if (c === QUOTE) {
    let to = i;
    for (;;) {
      to = text.indexOf('"', to + 1);
      let slashes = 0;
      while (text.charCodeAt(to - 1 - slashes) === BACKSLASH) slashes++;
      if (slashes % 2 === 0) return to + 1;
    }
  }
  if (c !== OPEN && c !== OPEN_LIST) {
    while (i < text.length && !/[,}\]\s]/.test(text[i])) i++;
    return i;
  }
  for (let depth = 0; ; i++) {
    const at = text.charCodeAt(i);
    if (at === QUOTE) i = endOf(text, i) - 1;
    else if (at === OPEN || at === OPEN_LIST) depth++;
    else if ((at === CLOSE || at === CLOSE_LIST) && --depth === 0) return i + 1;
  }
}

/** The columns of a row, each with its value as the text that came. */
export function fieldsOf(row: string) {
  const fields = new Map<string, string>();
  const next = (i: number) => {
    while (/[\s,:]/.test(row[i])) i++;
    return i;
  };
  for (let i = next(1); row[i] === '"'; ) {
    const name = endOf(row, i);
    const value = next(name);
    const end = endOf(row, value);
    fields.set(JSON.parse(row.slice(i, name)), row.slice(value, end));
    i = next(end);
  }
  return fields;
}

// The sheets ---------------------------------------------------------------------------------------------------------

/** What a program of sheets would run: it may pass over what is blank before the sign. */
const FORMULA = /^[\s\p{C}]*[=+\-@]/u;

const quoted = (text: string) => (/[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
export const textCell = (text: string) => quoted(FORMULA.test(text) ? `'${text}` : text);

/** A value of the answer as a sheet of Brazil reads it. */
export function cellOf(raw: string) {
  if (raw === "null") return "";
  if (raw === "true") return "sim";
  if (raw === "false") return "não";
  if (raw[0] === '"') return textCell(JSON.parse(raw));
  // On one line, however the JSON was laid out: only what is outside its texts is blank.
  if (raw[0] === "{" || raw[0] === "[") return quoted(raw.replace(/("[^"\\]*(?:\\.[^"\\]*)*")|\s+/g, "$1"));
  return raw.replace(".", ",");
}

export const CSV_START = "\ufeff";
export const csvLine = (cells: string[]) => `${cells.join(";")}\r\n`;

/** The columns that say what a row is called, in this order. */
const NAMES = ["name", "title", "display_name"];
const ID = /^"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}"$/;

/**
 * What the first reading learns for the sheets, which are written in the second: what each row is called, and which
 * columns hold the id of a row of another table that has a name. Known by the ids themselves, so a table made later needs
 * nothing here.
 */
export function names() {
  const called = new Map<string, { table: string; name: string }>();
  const linked = new Set<string>();
  /** The ids of a column of which nothing is known yet: the rows that they name may come later. */
  const waiting = new Map<string, Set<string>>();
  const tables: string[] = [];
  const key = (table: string, column: string) => `${table}.${column}`;
  /** Whether an id is that of a row of another table that has a name. */
  const elsewhere = (table: string, id: string) => (called.get(id)?.table ?? table) !== table;

  return {
    learn(table: string, row: string) {
      if (tables.at(-1) !== table) tables.push(table);
      const fields = fieldsOf(row);
      const name = NAMES.find((column) => fields.has(column));
      const id = fields.get("id");
      if (id && name) called.set(id, { table, name: fields.get(name)! });
      for (const [column, raw] of fields) {
        const at = key(table, column);
        if (column === "id" || linked.has(at) || !ID.test(raw)) continue;
        if (elsewhere(table, raw)) {
          linked.add(at);
          waiting.delete(at);
        } else waiting.set(at, (waiting.get(at) ?? new Set()).add(raw));
      }
    },
    /** Once every row was read. */
    done() {
      for (const [at, ids] of waiting) if ([...ids].some((id) => elsewhere(at.slice(0, at.indexOf(".")), id))) linked.add(at);
      waiting.clear();
    },
    /** The tables that have a row, in the order they came. */
    tables,
    links: (table: string, column: string) => linked.has(key(table, column)),
    /** As a cell: nothing for a row that is not in the answer, or that has no name. */
    nameOf: (raw: string) => cellOf(called.get(raw)?.name ?? "null"),
  };
}
export type Names = ReturnType<typeof names>;

/** How a table is written: `head`, then each row by the columns of the first, with a name beside each id. */
export function sheetOf(table: string, first: string, known: Names) {
  const columns = [...fieldsOf(first).keys()];
  const links = new Set(columns.filter((column) => known.links(table, column)));
  const beside = (column: string) => {
    const name = column.replace(/_id$/, "_name");
    return name === column || columns.includes(name) ? `${column}_name` : name;
  };
  return {
    head: CSV_START + csvLine(columns.flatMap((c) => (links.has(c) ? [c, beside(c)] : [c])).map(textCell)),
    line(row: string) {
      const fields = fieldsOf(row);
      return csvLine(
        columns.flatMap((c) => {
          const raw = fields.get(c) ?? "null";
          return links.has(c) ? [cellOf(raw), known.nameOf(raw)] : [cellOf(raw)];
        }),
      );
    },
  };
}

// The words ----------------------------------------------------------------------------------------------------------

/** What each sheet holds. One that is not here is of a table made later, and says so in general. */
const SHEETS: Record<string, string> = {
  attachments: "a lista dos anexos dos registros",
  board_notes: "as notas do mural",
  categories: "as categorias de lançamentos",
  category_limits: "os tetos do mês",
  chore_completions: "cada vez que uma tarefa da casa foi feita",
  chores: "as tarefas da casa",
  cities: "as cidades",
  city_tips: "as dicas de cada cidade",
  conversations: "suas conversas com o assistente",
  countries: "a lista de países",
  companies: "as empresas em que você trabalha, ou trabalhou",
  entries: "os registros, com as reuniões e o que é de trabalho",
  entry_people: "de quem fala cada registro",
  finance_settings: "até quando os registros de dinheiro estão completos",
  important_dates: "aniversários e outras datas",
  installment_plans: "as compras parceladas",
  members: "quem é da casa",
  messages: "as mensagens das suas conversas",
  moments: "os momentos da retrospectiva",
  pending_actions: "as sugestões do assistente",
  people: "as pessoas citadas nos registros e as das empresas",
  place_visits: "as visitas a lugares",
  places: "os lugares",
  recurring_costs: "os custos de todo mês",
  reminders: "os lembretes",
  shopping_items: "a lista de compras",
  statement_imports: "as faturas importadas",
  subcategories: "as subcategorias",
  tidy_dismissed: "o que foi dado como certo em Para arrumar",
  tip_photos: "a lista das fotos das dicas",
  transactions: "os lançamentos, com as parcelas",
  trip_bookings: "as reservas das viagens",
  trip_checklist_items: "o checklist das viagens",
  trip_photos: "a lista das fotos do álbum de cada viagem",
  trip_stops: "as paradas de cada viagem",
  trips: "as viagens",
  visit_items: "o que foi pedido em cada visita",
  visit_photos: "a lista das fotos das visitas",
  visited_marks: "países e estados marcados à mão",
};

/** "LEIA-ME.txt". `tables`: the ones that have a sheet. */
export function readMe({ name, now, timeZone, tables }: { name: string; now: Date; timeZone: string; tables: string[] }) {
  const { date, time } = localParts(now, timeZone);
  const lines = [
    "My Brain: uma cópia dos seus dados",
    "",
    `Feita em ${fullDay(date)}, às ${time} (${timeZone}).`,
    `É a cópia de ${name}: tem o que é da casa e o que é só seu.`,
    "",
    "O que tem aqui",
    "",
    "LEIA-ME.txt: este texto.",
    "dados.json: a cópia exata de tudo, para um programa ler.",
    ...tables.map((table) => `planilhas/${table}.csv: ${SHEETS[table] ?? "outros dados do My Brain"}.`),
    "",
    "Nas planilhas, ao lado de cada código de outra planilha há uma coluna com o nome dele. Um texto que uma planilha tomaria por fórmula começa com um apóstrofo. Em dados.json tudo está como é.",
    "",
    "O que não tem",
    "",
    "Anexos e fotos: ficam no outro arquivo, o de Baixar anexos e fotos.",
    "O que é só da outra pessoa da casa.",
    "",
    "Este arquivo tem dados pessoais e valores: guarde em lugar seguro.",
  ];
  return CSV_START + lines.map((line) => `${line}\r\n`).join("");
}
