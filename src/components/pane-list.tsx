"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Done, useSay } from "./done-line";
import { type Edit, withUndo } from "./edit-dialog";
import { EditPane } from "./edit-pane";
import { inItsPlace } from "./in-place";
import { light } from "./motion";
import { askPane, isRoomy, leavePane, useRoomy } from "./pane";
import { hasUnsaved } from "./unsaved";

type Line = { id: string; edit?: Edit };
/** What a list calls the lines beside the one that is open, and what it says when that one is no longer in it. */
export type ListWords = { previous: string; next: string; left: string };
/** In the place of an id: the form of a new one. */
const FRESH = "nova";
const none: never[] = [];

/**
 * A table whose lines open beside it (`EditPane`) where the window has the room, and all of whose lines are one stop of the
 * keyboard, walked with the arrows, Home and End. `box` holds the table, each line of which has its id as `data-row` and
 * begins with a button; `press` opens one, and answers false where it is a dialog that opens. The line that was pressed
 * stays where it was in the window, when the pane comes and when it goes. `at`: what the list was asked for; when that
 * changes, what was open is closed. `folded`: lines that are not shown; one of them that is open brings them all. `fresh`:
 * what `create` opens, the form of a new one, which then is open as any other. `quiet`: a line leaves the list by its own
 * hand too, a Tick or a clock, which says so with its way back, and nothing is said over that.
 */
export function usePaneList<T extends Line>({ rows: given, folded = none, at = "", words, fresh, quiet = false }: { rows: T[]; folded?: T[]; at?: string; words: ListWords; fresh?: Edit; quiet?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const say = useSay();
  const roomy = useRoomy();
  const [picked, setPicked] = useState<{ id: string; at: string } | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const id = picked?.at === at ? picked.id : null;
  const rows = folded.some((t) => t.id === id) ? [...given, ...folded] : given;
  const place = rows.findIndex((t) => t.id === id);

  /** The line that is open, as it was last seen, and where: a save may take it off the list. */
  const [last, setLast] = useState<{ line: T; place: number } | null>(null);
  if (place >= 0 && (last?.line !== rows[place] || last.place !== place)) setLast({ line: rows[place], place });
  const open: Line | null = id === null ? null : id === FRESH ? { id, edit: fresh } : place >= 0 ? rows[place] : last?.line.id === id ? last.line : null;

  const lineOf = (line: string | undefined) => (line ? box.current?.querySelector<HTMLElement>(`[data-row="${line}"]`) : null);
  const buttonOf = (line: string | undefined) => lineOf(line)?.querySelector<HTMLElement>("[data-opens]") ?? lineOf(line)?.querySelector<HTMLElement>("button");
  /** The line that is now where the last one was. */
  const instead = () => buttonOf(rows[Math.min(last?.place ?? 0, rows.length - 1)]?.id);
  /** The answer to a save, until the list that comes with it is here. */
  const saved = useRef<Done | null>(null);
  /** How many times something else was done to the line that is open, which starts its forms again. */
  const [again, setAgain] = useState(0);
  /** It was just pressed, and is not moved to be seen better. */
  const pressed = useRef(false);
  /** What opened the form of a new one. */
  const from = useRef<HTMLElement | null>(null);

  const show = useCallback((line: string) => setPicked({ id: line, at }), [at]);
  const press = useCallback(
    (line: string) => {
      if (!isRoomy()) return false;
      if (line === id) document.querySelector<HTMLElement>("[data-pane] form :is(input:not([type=hidden]), select)")?.focus();
      else if (id) askPane(() => show(line));
      else
        leavePane(() => {
          pressed.current = true;
          inItsPlace(() => box.current?.querySelector(`[data-row="${line}"]`), () => show(line));
        });
      return true;
    },
    [id, show],
  );
  const create = useCallback(
    (control: HTMLElement | null) => {
      if (!isRoomy()) return false;
      from.current = control;
      if (id === FRESH) document.querySelector<HTMLElement>("[data-pane] form :is(input:not([type=hidden]), select)")?.focus();
      else if (id) askPane(() => show(FRESH));
      else leavePane(() => show(FRESH));
      return true;
    },
    [id, show],
  );
  const closed = (back: boolean) => {
    const line = lineOf(open?.id);
    const top = line?.getBoundingClientRect().top ?? -1;
    const seen = top >= 0 && top < window.innerHeight;
    const shut = () => setPicked(null);
    if (!back || !open) return inItsPlace(() => (seen ? lineOf(open?.id) : null), shut);
    inItsPlace(
      () => (seen ? lineOf(open.id) : null),
      shut,
      () => {
        const to = id === FRESH ? from.current : (buttonOf(open.id) ?? instead());
        to?.focus({ preventScroll: seen });
        // The bar puts its buttons back a moment after it has its room again.
        if (to && document.activeElement !== to) requestAnimationFrame(() => requestAnimationFrame(() => to.focus()));
      },
    );
  };

  useEffect(() => {
    const stays = pressed.current;
    pressed.current = false;
    if (!stays && id && place >= 0) box.current?.querySelector(`[data-row="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    // Where it is now, when it is opened or the page has another width.
  }, [id, place, roomy]);

  /** The list that came does not have the line that is open. */
  const missed = useEffectEvent(() => {
    // Something was typed since: it stays, and its save says what became of it.
    if (!saved.current && hasUnsaved(document.querySelector("[data-pane]"))) return;
    const done = saved.current;
    saved.current = null;
    const told = quiet && document.querySelector("[data-line]:not([data-leaving])");
    if (done ? !done.removed : !told) say(done ? { ...done, text: `Salvo. ${words.left}` } : { text: words.left });
    flushSync(() => setPicked(null));
    (instead() ?? box.current?.closest("section")?.querySelector<HTMLElement>("h2"))?.focus();
  });
  const arrived = useEffectEvent(() => {
    const made = id === FRESH ? saved.current?.made : undefined;
    if (made && rows.some((t) => t.id === made)) return void queueMicrotask(() => show(made));
    if (id === null || id === FRESH) return;
    // After what is being drawn now.
    if (place < 0) return void queueMicrotask(() => missed());
    if (!saved.current) return;
    if (saved.current.removed) setAgain((n) => n + 1);
    saved.current = null;
    const row = lineOf(id);
    if (row) light(row);
  });
  useEffect(() => arrived(), [given, id]);

  const pane = open?.edit ? (
    <EditPane
      of={`${open.id} ${again}`}
      edit={open.edit}
      names={words}
      previous={place > 0 ? () => show(rows[place - 1].id) : null}
      next={place >= 0 && place < rows.length - 1 ? () => show(rows[place + 1].id) : null}
      closed={closed}
      saved={(answer) => {
        const done = withUndo(open.edit!, answer);
        const { made, undo } = done;
        // What is undone here is not there any more: it is closed first, and nothing says that it left the list.
        const said =
          made && undo
            ? {
                ...done,
                undo: () => {
                  if (!hasUnsaved(document.querySelector("[data-pane]"))) setPicked((now) => (now?.id === made ? null : now));
                  return undo();
                },
              }
            : done;
        saved.current = said;
        say(said);
      }}
    />
  ) : null;

  return {
    box,
    rows,
    /** The line that is open, and the one that Tab goes to. */
    id,
    stop: rows.some((t) => t.id === held) ? held : id && place >= 0 ? id : rows[0]?.id,
    roomy,
    press,
    create,
    pane,
    /** What a line of a list, which has other controls too, gives to the one that opens it. */
    opens: (line: string) => ({ instead: () => press(line), own: { "data-opens": "" as const, "aria-current": line === id ? ("true" as const) : undefined, "aria-haspopup": roomy ? undefined : ("dialog" as const) } }),
    /** Something else was done to the line that is open, and said: if it leaves the list, nothing more is. */
    did: (line: string, done: Done) => {
      if (line === id) saved.current = { ...done, removed: true };
    },
    /** For the element that holds the lines. */
    walk: {
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        const line = e.target.closest<HTMLElement>("[data-row]")?.dataset.row;
        if (line) setHeld(line);
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        const on = e.target instanceof HTMLElement && e.target.matches("button, a") ? e.target.closest<HTMLElement>("[data-row]") : null;
        if (!on || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        const now = rows.findIndex((t) => t.id === on.dataset.row);
        const to = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: rows.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        buttonOf(rows[to]?.id)?.focus();
      },
    },
  };
}
