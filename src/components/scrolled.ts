import { useEffect, useEffectEvent } from "react";

/** Tells `look` how far down the page is: once it is there, and each time that it moves or changes its size. */
export function useScrolled(look: (y: number) => void) {
  const tell = useEffectEvent(() => look(window.scrollY));
  useEffect(() => {
    const act = () => tell();
    const first = requestAnimationFrame(act);
    addEventListener("scroll", act, { passive: true });
    addEventListener("resize", act);
    return () => {
      cancelAnimationFrame(first);
      removeEventListener("scroll", act);
      removeEventListener("resize", act);
    };
  }, []);
}
