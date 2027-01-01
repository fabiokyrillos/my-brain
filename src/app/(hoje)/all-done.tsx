"use client";

import { useState } from "react";
import { button } from "@/components/button";

/** All of the day is done: it says so, and opens what was, each to be put back. */
export function AllDone({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-col items-center gap-1 pt-5 pb-3 text-center">
        <p className="font-display text-title-2 font-bold">Tudo feito por hoje</p>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={button.tonal}>
          {open ? "Esconder o que foi feito" : "Ver o que foi feito"}
        </button>
      </div>
      {open ? children : null}
    </>
  );
}
