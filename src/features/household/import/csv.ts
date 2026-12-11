/**
 * Reading a CSV file the owner sends to Conversar (task 1.1, ADR-209).
 *
 * The file is untrusted data. Nothing here interprets a cell: it splits bytes
 * into rows of strings, and `template.ts` decides what a string may become.
 * Casa's own reader (`casa/supabase/functions/_shared/csv.ts`) split on commas
 * and line breaks only, so a spreadsheet saved with semicolons, or a quoted
 * cell holding a line break, came out wrong; this one does not.
 */

const BOM = "﻿";

/** UTF-8 when the bytes are UTF-8; otherwise Windows-1252, as a pt-BR spreadsheet saves. */
export function decodeCsv(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  return text.startsWith(BOM) ? text.slice(BOM.length) : text;
}

type Delimiter = "," | ";" | "\t";

/** The delimiter the header uses most, outside quotes. A tie goes to the comma. */
function detectDelimiter(text: string): Delimiter {
  const counts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "\n" || char === "\r")) break;
    else if (!quoted && (char === "," || char === ";" || char === "\t")) counts[char] += 1;
  }
  if (counts[";"] > counts[","] && counts[";"] >= counts["\t"]) return ";";
  if (counts["\t"] > counts[","] && counts["\t"] > counts[";"]) return "\t";
  return ",";
}

/**
 * RFC 4180, leniently: quoted cells may hold the delimiter, a doubled quote and
 * a line break; CRLF and LF both end a row; each cell is trimmed; a row whose
 * cells are all empty is dropped.
 */
export function parseCsv(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value.length > 0)) rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      endCell();
    } else if (char === "\n") {
      endRow();
    } else if (char === "\r") {
      if (text[index + 1] !== "\n") endRow();
    } else {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) endRow();
  return rows;
}
