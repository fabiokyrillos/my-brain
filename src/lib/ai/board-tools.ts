import "server-only";
import { NOTE_MAX, type Note, readBoard, readTicked, saveNote, short, signed, tickNote } from "@/lib/board";
import { fold } from "@/lib/text";
import { oneOf } from "@/lib/vocab";
import { NOTHING, groupedLines } from "./house-tools";
import { type Args, type Turn, object, str, tool } from "./turn";

/** The board ("mural") in the conversation: each tool wraps one read or one plain write, and answers in words. */

const NAMED = 'Only when the person names the board ("mural").';

export const boardTools = () => [
  tool("board", `The notes on the household's board, newest first. ${NAMED}`, object({})),
  tool("board_add", `Put notes on the household's board ("anota no mural: …"). ${NAMED} Anything else to be remembered is save_entry, and anything with a time is set_reminder.`, object({
    notes: { type: "array", items: { type: "string" }, description: `1 to 10 notes, in the person's own words, lightly cleaned, never rewritten; ${NOTE_MAX} characters each at most.` },
  })),
  tool("board_done", `Tick notes, which takes them off the board ("tira … do mural"), or put ticked ones back on it. ${NAMED}`, object({
    notes: { type: "array", items: { type: "string" }, description: "The part of each note that the person said; after a question of yours, the option chosen, in full." },
    action: { type: "string", enum: ["tick", "put_back"] },
  })),
];

const counted = (n: number) => (n === 0 ? "nenhuma nota no mural" : n === 1 ? "1 nota no mural" : `${n} notas no mural`);
const said = (v: unknown) => (Array.isArray(v) ? v : []).map((n) => str(n, 2000)).filter((n): n is string => Boolean(n));

async function board(turn: Turn) {
  const notes = await readBoard(turn.db);
  return { found: counted(notes.length), ...groupedLines(turn, "lines", [{ name: "", lines: notes.map((n) => `- ${short(n.content, NOTE_MAX)} (${signed(n, turn.timezone)})`) }]) };
}

/** Whether the person's message, or one of the last few before it, names the board: checked here as well as in the prompt. */
async function boardWasNamed(turn: Turn) {
  const names = (text: string) => /\bmural\b/.test(fold(text));
  if (names(turn.rawText)) return true;
  const { data } = await turn.db.from("messages").select("content").eq("conversation_id", turn.conversationId).order("created_at", { ascending: false }).limit(4);
  return (data ?? []).some((m) => names(m.content as string));
}

async function boardAdd(turn: Turn, a: Args) {
  if (!(await boardWasNamed(turn))) return { error: `The person did not name the board: use save_entry, or set_reminder when it has a time. ${NOTHING}` };
  const notes = said(a.notes);
  if (notes.length === 0) return { error: `Ask what to write. ${NOTHING}` };
  if (notes.length > 10) return { error: `At most 10 notes at a time. ${NOTHING}` };
  const added: string[] = [];
  const failed: { note: string; why: string }[] = [];
  for (const content of notes) {
    const saved = await saveNote(turn.db, content, { source: turn.channel });
    if ("error" in saved) failed.push({ note: short(content), why: saved.error });
    else {
      turn.us.push({ did: "note", id: saved.id });
      added.push(content);
    }
  }
  return { added, ...(failed.length ? { not_saved: failed } : {}) };
}

/** The notes that the words mean: the whole text, then a part of it, then every word in it. */
function fitting(notes: Note[], label: (n: Note) => string, words: string) {
  const wanted = fold(words.replace(/\s+/g, " "));
  const each = wanted.split(" ").filter((w) => w.length > 2);
  const text = (n: Note) => fold(short(n.content, Infinity));
  const tests = [
    (n: Note) => fold(label(n)) === wanted,
    (n: Note) => text(n) === wanted,
    (n: Note) => text(n).includes(wanted),
    (n: Note) => each.length > 0 && each.every((w) => text(n).includes(w)),
  ];
  return tests.map((fits) => notes.filter(fits)).find((list) => list.length > 0) ?? [];
}

async function boardDone(turn: Turn, a: Args) {
  const action = oneOf(["tick", "put_back"] as const, a.action);
  const names = said(a.notes);
  if (!action || names.length === 0) return { error: `Ask which note. ${NOTHING}` };
  const ticking = action === "tick";
  let notes = ticking ? await readBoard(turn.db) : (await readTicked(turn.db)).notes;
  // The options of a question: notes of one text are told apart by who and when.
  const all = notes;
  const label = (n: Note) => {
    const text = short(n.content);
    return all.some((x) => x.id !== n.id && fold(short(x.content)) === fold(text)) ? `${text} (${signed(n, turn.timezone)})` : text;
  };
  const [changed, missing]: string[][] = [[], []];
  const which: { said: string; could_be: string[] }[] = [];
  for (const words of names) {
    const found = fitting(notes, label, words);
    const options = [...new Set(found.map(label))];
    // Notes that nothing tells apart are the same to the person: the newest is taken.
    const [n] = found;
    if (options.length > 1) which.push({ said: words, could_be: options });
    else if (!n || !(await tickNote(turn.db, n.id, ticking ? { by: turn.userId } : null))) missing.push(words);
    else {
      turn.us.push(ticking ? { did: "note_tick", id: n.id } : { did: "note_back", id: n.id, by: n.done_by, at: n.done_at as string });
      changed.push(short(n.content));
      notes = notes.filter((x) => x.id !== n.id);
    }
  }
  return {
    [ticking ? "taken_off_the_board" : "back_on_the_board"]: changed,
    ...(which.length ? { ask_which: which, ask_note: "Nothing was changed for these: ask which one, with the options numbered, one per line." } : {}),
    ...(missing.length ? { [ticking ? "not_on_the_board" : "not_among_the_ticked"]: missing } : {}),
  };
}

export const BOARD_HANDLERS: Record<string, (turn: Turn, args: Args) => Promise<unknown>> = {
  board,
  board_add: boardAdd,
  board_done: boardDone,
};
