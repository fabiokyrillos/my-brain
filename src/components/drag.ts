import { type RefObject, useEffect, useEffectEvent, useLayoutEffect } from "react";
import { type Height, heightsOf, landing, placeOf } from "@/lib/sheet-heights";

/** Where a sheet can be dragged: on a computer it is a box in the middle, or a panel at the side. */
const PHONE = "(width < 64rem)";
/** How far a finger goes before it is a drag, and not a press. */
const SLACK = 6;

/**
 * Tells a sheet how much of the screen is really in view (`--view-top`, `--view-height`), so that its foot stays above the
 * keyboard of a phone. Not while the person zooms.
 */
export function useInView(box: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const [view, sheet] = [window.visualViewport, box.current];
    if (!on || !view || !sheet) return;
    const fit = () => {
      if (view.scale > 1.01) return;
      const shorter = view.height < parseFloat(sheet.style.getPropertyValue("--view-height") || "0") - 1;
      sheet.style.setProperty("--view-top", `${view.offsetTop}px`);
      sheet.style.setProperty("--view-height", `${view.height}px`);
      if (!shorter) return;
      // Once it has its new height, the field in use is not left behind the foot.
      void Promise.allSettled(sheet.getAnimations().map((m) => m.finished)).then(() => {
        const field = document.activeElement;
        if (field && field !== sheet && sheet.contains(field)) field.scrollIntoView({ block: "nearest" });
      });
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [box, on]);
}

const put = (sheet: HTMLElement, height: number | null, down: number) => {
  if (height === null) sheet.style.removeProperty("--h");
  else sheet.style.setProperty("--h", `${height}px`);
  if (down) sheet.style.setProperty("--down", `${down}px`);
  else sheet.style.removeProperty("--down");
};

/** Forgets where a sheet was dragged to. */
export const putBack = (sheet: HTMLElement) => {
  put(sheet, null, 0);
  delete sheet.dataset.dragging;
};

/** The nearest thing around `from` that has something to scroll. */
function scroller(from: Element, sheet: HTMLElement) {
  for (let el: Element | null = from; el && el !== sheet; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/**
 * A sheet that follows the finger: by its head (`data-grab`) up and down, and by what is in it, downwards, while that is
 * at its top. Let go, it goes to the nearest of its heights, or leaves. `heights`: it has two; without, only its own.
 * `away`: leaves as the person does, and says whether it left.
 */
export function useDrag(box: RefObject<HTMLElement | null>, { on, heights = false, turn, away }: { on: boolean; heights?: boolean; turn?: (height: Height) => void; away: () => boolean }) {
  const leave = useEffectEvent(away);
  const change = useEffectEvent((height: Height) => turn?.(height));

  useEffect(() => {
    const sheet = box.current;
    if (!on || !sheet) return;
    /** The drag under way: where it began, and the last places of the finger, which say how fast it goes. */
    let drag: { y: number; tall: number; seen: { y: number; at: number }[] } | null = null;
    let began: { x: number; y: number; head: boolean; from: Element } | null = null;
    let dragged = false;

    const range = () => (heights ? heightsOf(window.visualViewport?.height ?? window.innerHeight) : { medium: sheet.offsetHeight, large: sheet.offsetHeight });
    let ends = range();
    /** On a phone it stands at the foot; what lies beside the page says it by its place. */
    const atFoot = () => ("peek" in sheet.dataset ? getComputedStyle(sheet).position === "sticky" : matchMedia(PHONE).matches);
    const start = (y: number) => {
      ends = range();
      drag = { y, tall: sheet.offsetHeight, seen: [{ y, at: performance.now() }] };
      dragged = true;
      sheet.dataset.dragging = "";
    };
    const move = (y: number) => {
      if (!drag) return;
      drag.seen = [...drag.seen.slice(-4), { y, at: performance.now() }];
      const { height, down } = placeOf(drag.tall - (y - drag.y), ends);
      put(sheet, heights ? height : null, down);
    };
    const end = () => {
      began = null;
      if (!drag) return;
      const [first, last] = [drag.seen[0], drag.seen[drag.seen.length - 1]];
      const still = performance.now() - last.at > 100;
      const speed = still || last.at === first.at ? 0 : (last.y - first.y) / (last.at - first.at);
      const to = landing(drag.tall - (last.y - drag.y), speed, ends);
      drag = null;
      // With something to lose it asks first, and comes back to where it was.
      if (to === "away" && leave()) return;
      sheet.dataset.settling = "";
      delete sheet.dataset.dragging;
      put(sheet, null, 0);
      if (to !== "away") change(to);
      setTimeout(() => delete sheet.dataset.settling, 260);
    };

    // By the head: the mouse of a narrow window too.
    const down = (e: PointerEvent) => {
      dragged = false;
      const from = e.target instanceof Element ? e.target : null;
      if (!e.isPrimary || e.button > 0 || !from?.closest("[data-grab]") || from.closest("dialog, [data-peek]") !== sheet || !atFoot()) return;
      began = { x: e.clientX, y: e.clientY, head: true, from };
    };
    const go = (e: PointerEvent) => {
      if (!began?.head) return;
      if (!drag && Math.abs(e.clientY - began.y) > SLACK) {
        sheet.setPointerCapture(e.pointerId);
        start(began.y);
      }
      move(e.clientY);
    };
    // By what is in it: only a touch, and only before the browser takes it for a scroll.
    const touch = (e: TouchEvent) => {
      const from = e.target instanceof Element ? e.target : null;
      if (began?.head || e.touches.length !== 1 || !from || from.closest("[data-grab], input[type=range]") || from.closest("dialog, [data-peek]") !== sheet || !atFoot()) return;
      began = { x: e.touches[0].clientX, y: e.touches[0].clientY, head: false, from };
    };
    const slide = (e: TouchEvent) => {
      if (!began || began.head) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (!drag) {
        const [across, along] = [Math.abs(x - began.x), y - began.y];
        if (along <= 0 || across > along || !e.cancelable || (scroller(began.from, sheet)?.scrollTop ?? 0) > 0) {
          if (Math.max(across, Math.abs(along)) > 1) began = null;
          return;
        }
        // Its first moves say whose it is: an iPhone would begin to scroll with them.
        if (along < SLACK) return e.preventDefault();
        start(began.y);
      }
      e.preventDefault();
      move(y);
    };
    // The end of a drag is no press.
    const press = (e: MouseEvent) => {
      // `detail` is 0 for a press made with the keyboard.
      if (!dragged || e.detail === 0) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };

    sheet.addEventListener("pointerdown", down);
    sheet.addEventListener("pointermove", go);
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
    sheet.addEventListener("touchstart", touch, { passive: true });
    sheet.addEventListener("touchmove", slide, { passive: false });
    sheet.addEventListener("touchend", end);
    sheet.addEventListener("touchcancel", end);
    sheet.addEventListener("click", press, true);
    return () => {
      sheet.removeEventListener("pointerdown", down);
      sheet.removeEventListener("pointermove", go);
      sheet.removeEventListener("pointerup", end);
      sheet.removeEventListener("pointercancel", end);
      sheet.removeEventListener("touchstart", touch);
      sheet.removeEventListener("touchmove", slide);
      sheet.removeEventListener("touchend", end);
      sheet.removeEventListener("touchcancel", end);
      sheet.removeEventListener("click", press, true);
    };
  }, [box, on, heights]);
}
