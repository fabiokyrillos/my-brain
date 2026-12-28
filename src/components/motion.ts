import { HOLD } from "@/lib/feedback";

/** Whether the person asked for no motion: what would move fades instead. */
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The item of a list that a control is in. */
export const rowOf = (control: Element | null) => control?.closest<HTMLElement>("li") ?? null;

/**
 * What the row of a `control` does when it is on its way out of a list: ticked (`struck`), its title is struck at once and
 * it stays in sight for a moment; then `close` folds it, and what is under it comes up. `back` puts it as it was: the
 * change failed, or the page has a new list, where the same row may still be.
 */
export function goingRow(control: Element | null, struck: boolean) {
  const row = rowOf(control);
  const held = pause(struck ? HOLD : 0);
  let closing: Animation | undefined;
  if (struck) row?.setAttribute("data-struck", "");
  return {
    async close() {
      await held;
      if (!row?.isConnected) return;
      const [frames, duration] = still()
        ? [[{ opacity: 1 }, { opacity: 0 }], 120]
        : [
            [
              { height: `${row.offsetHeight}px`, minHeight: 0, opacity: 1, overflow: "clip" },
              { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, overflow: "clip" },
            ],
            240,
          ];
      closing = row.animate(frames as Keyframe[], { duration: duration as number, easing: token("--ease-standard"), fill: "forwards" });
      await closing.finished.catch(() => {});
    },
    back() {
      closing?.cancel();
      row?.removeAttribute("data-struck");
    },
  };
}

/** Lights a row that has just changed: the colour of a note, which fades. */
export function light(row: HTMLElement) {
  // What stands on the colour of a note already is lit with that of today.
  const [note, today] = [token("--color-note"), token("--color-sun-tint")];
  const colour = row.querySelector("[data-on=paper]") || row.matches("[data-on=paper]") ? today : note;
  row.animate([{ backgroundColor: colour, boxShadow: `-0.5rem 0 ${colour}, 0.5rem 0 ${colour}`, offset: 0 }], { duration: 600, easing: "ease-out" });
}

/** What the words of a row are compared by, to tell one that is new from one that was only drawn again. */
const wordsOf = (row: Element) => row.textContent ?? "";
/** An item of a list, or a line of a table that asks for the same. */
const ITEM = "li, tr[data-follow]";
/** The items in sight of the lists of the page, but for those that only hold others. */
const rowsOf = (page: Element) => [...page.querySelectorAll<HTMLElement>(ITEM)].filter((li) => li.getClientRects().length > 0 && !li.querySelector("li") && !li.closest("dialog, nav"));

/**
 * After a save: its row is lit, where the page has it now. `control` is what the form was opened with: in a row, the row is
 * that one, or the one that took its place in another list; elsewhere, it is the one that the page did not have. A new one
 * is also brought into sight, but for `stay`, where the person goes on typing.
 */
export function followSaved(control: Element | null, { stay = false }: { stay?: boolean } = {}) {
  const page = document.getElementById("conteudo");
  if (!page) return;
  const [own, address] = [control?.closest<HTMLElement>(ITEM) ?? null, location.href];
  const before = new Set<Element>(rowsOf(page));
  const words = new Set(rowsOf(page).filter((row) => row !== own).map(wordsOf));
  const look = () => {
    if (location.href !== address || !page.isConnected) return true;
    if (own?.isConnected && own.getClientRects().length > 0) {
      light(own);
      return true;
    }
    const fresh = rowsOf(page).find((row) => !before.has(row) && !words.has(wordsOf(row)));
    if (!fresh) return false;
    light(fresh);
    if (!stay) fresh.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
    return true;
  };
  // The sheet leaves first; then the page may still be on its way.
  const until = Date.now() + 4000;
  const again = () => {
    if (!look() && Date.now() < until) setTimeout(again, 120);
  };
  setTimeout(again, 260);
}
