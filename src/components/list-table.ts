/** The looks of a table of a computer whose lines are one line each: that of "Lançamentos", and those of "Compromissos". */

export const cell = "px-2 py-1";
export const quiet = "text-meta text-muted";
const head = "h-9 border-b border-line bg-paper text-label text-muted";
/** Heads that stay in view under the bar; `alone`: only where the table has the page for itself. */
export const headLook = { always: `sticky top-(--top) z-peek ${head}`, alone: `unpaired:sticky unpaired:top-(--top) unpaired:z-peek ${head}` };
export const tableLook = "w-full border-separate border-spacing-0 text-left";
export const bodyLook = "[&>tr>td]:border-b [&>tr>td]:border-line";
/** A line that answers to the press as a whole, and the one that is open beside the list, whose first cell has the mark. */
export const lineLook = (open: boolean) =>
  `answers relative h-9 scroll-mt-[calc(var(--top)+2.25rem)] scroll-mb-16 ${open ? "bg-card" : "focus-within:bg-sunken hover:bg-sunken"} [&_button]:scroll-mt-[calc(var(--top)+3rem)] [&_button]:scroll-mb-16`;
export const openMark = (open: boolean) => (open ? "shadow-[inset_3px_0_0_var(--color-sun)]" : "");
