"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./icons";

/**
 * "Mais detalhes": the fields of a form that are seldom filled in, closed to begin with. They are of the form also while
 * they are closed, and it opens by itself when something in it is refused, on the field that was. `of`: what is there.
 */
export function MoreDetails({ of, children }: { of: string; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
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
  return (
    <details ref={box} className="group/more border-t border-line">
      <summary className="press flex min-h-row cursor-pointer list-none items-center gap-3 rounded-field py-1 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-label">Mais detalhes</span>
          <span className="text-meta text-muted group-open/more:hidden">{of}</span>
        </span>
        <Icon name="down" size={18} className="text-muted transition-transform duration-fast group-open/more:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 pt-1">{children}</div>
    </details>
  );
}
