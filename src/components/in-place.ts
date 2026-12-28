import { flushSync } from "react-dom";

const byHand = (main: HTMLElement) => {
  const ease = () => {
    // What the window no longer needs of it goes as the person scrolls up, where it is not seen.
    const over = main.getBoundingClientRect().bottom - window.innerHeight;
    if (over > 0) main.style.minHeight = `${main.offsetHeight - over}px`;
    if (main.isConnected && main.offsetHeight <= parseFloat(main.style.minHeight) + 1) return;
    main.style.minHeight = "";
    window.removeEventListener("scroll", ease);
  };
  window.addEventListener("scroll", ease, { passive: true });
};

/** Scrolls the page until the top of `line` is at `top` in the window; where the page is too short for that, it is made longer. */
function put(line: Element, top: number) {
  const by = line.getBoundingClientRect().top - top;
  if (Math.abs(by) < 0.5) return;
  const main = document.getElementById("conteudo");
  const lacks = window.scrollY + by + window.innerHeight - document.documentElement.scrollHeight;
  if (main && lacks > 0) {
    const first = !main.style.minHeight;
    main.style.minHeight = `${main.offsetHeight + Math.ceil(lacks)}px`;
    if (first) byHand(main);
  }
  window.scrollBy({ top: by, behavior: "instant" });
}

/**
 * Does `change`, which lays the page out again, and leaves a line where it was in the window: what opens beside a list
 * takes room from the page, and what stands over the list may take more lines. `then`: right after it, before it is seen.
 */
export function inItsPlace(find: () => Element | null | undefined, change: () => void, then?: () => void) {
  const top = find()?.getBoundingClientRect().top;
  const back = () => {
    const line = find();
    if (line && top !== undefined) put(line, top);
  };
  flushSync(change);
  if (then) {
    back();
    then();
  }
  // What only knows its new size a moment later, and what came in the place of what was closed.
  requestAnimationFrame(back);
}
