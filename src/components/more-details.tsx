"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/**
 * "Mais detalhes": the fields of a form that are seldom filled in, closed to begin with. They are of the form also while
 * they are closed, and it opens by itself when something in it is refused, on the field that was. `of`: what is there;
 * `filled`: once it was closed again, what was filled in, which takes the place of that; `now`: the same, for a form that
 * knows it at every moment, as what is in here may be filled in from outside. `open`: it is so to begin with.
 */
export function MoreDetails({ of, filled, now, open = false, children }: { of?: string; filled?: (form: FormData) => string[]; now?: string; open?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [told, setTold] = useState<string | null>(null);
  useEffect(() => {
    const details = box.current!;
    const watch = new MutationObserver(() => {
      const wrong = details.querySelector<HTMLElement>("[aria-invalid]");
      if (!wrong || details.open) return;
      details.open = true;
      // What was refused above it has the focus already.
      if (!details.closest("form")?.querySelector("[aria-invalid]:focus")) wrong.focus();
    });
    watch.observe(details, { subtree: true, attributes: true, attributeFilter: ["aria-invalid"] });
    return () => watch.disconnect();
  }, []);
  // Only what it is to begin with: what the person did stays, whatever is drawn again.
  const [first] = useState(open);
  return (
    <details
      ref={box}
      open={first}
      onToggle={(e) => {
        const form = e.currentTarget.closest("form");
        if (filled && form && !e.currentTarget.open) setTold(filled(new FormData(form)).join(", ") || null);
      }}
      className={`group/more col-span-full border-line ${filled || now ? "border-y" : "border-t"}`}
    >
      <summary className="press flex min-h-row cursor-pointer list-none items-center gap-3 rounded-field py-1 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-label">Mais detalhes</span>
          <span className="text-meta wrap-anywhere text-muted first-letter:uppercase group-open/more:hidden">{now ?? told ?? of}</span>
        </span>
        <Icon name="down" size={18} className="text-muted transition-transform duration-fast group-open/more:rotate-180" />
      </summary>
      <div className={`flex flex-col gap-3 pt-1 ${filled || now ? "pb-3" : ""}`}>{children}</div>
    </details>
  );
}
