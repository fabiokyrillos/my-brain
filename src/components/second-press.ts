import { SCENES } from "@/lib/scenes";
import { moveOf } from "@/lib/moves";

/** For this long after a page takes the place of another, a press where the one that brought it was does nothing: a finger that pressed twice does not open what has just come under it. */
const HELD = 350;
const NEAR = 24;
/** What stays, or changes nothing under the finger, and where two presses are meant: "Voltar", twice. */
const STAYS = "[data-top], [data-desk], [data-bar], [data-talk]";

let brought: { x: number; y: number; until: number } | null = null;

/** The app went from one address to another, or its page took the place of its shapes. */
export function placed(from?: string, to?: string) {
  if (!brought) return;
  if (from && to && !moveOf(from, to)) brought = null;
  else if (from || brought.until > 0) brought.until = performance.now() + HELD;
}

export function watchSecondPress() {
  if (!SCENES) return;
  const press = (e: MouseEvent) => {
    // A key that presses has no place.
    if (e.detail === 0 || !(e.target instanceof Element) || e.target.closest(STAYS)) return void (brought = null);
    if (brought && performance.now() < brought.until && Math.hypot(e.clientX - brought.x, e.clientY - brought.y) <= NEAR) {
      e.preventDefault();
      return e.stopImmediatePropagation();
    }
    brought = e.target.closest("a[href]") ? { x: e.clientX, y: e.clientY, until: 0 } : null;
  };
  const back = () => void (brought = null);
  addEventListener("click", press, { capture: true });
  addEventListener("popstate", back);
  return () => {
    removeEventListener("click", press, { capture: true });
    removeEventListener("popstate", back);
  };
}
