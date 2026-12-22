"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A submit button that needs a second tap, shown in the page itself (no browser dialogs). Its two labels share one
 * place, so that its width stays the same.
 */
export function ConfirmButton({ label = "Excluir", confirmLabel = "Toque de novo para excluir" }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const face = (text: string, shown: boolean) => <span className={`col-start-1 row-start-1 ${shown ? "" : "invisible"}`}>{text}</span>;
  return (
    <button
      type="submit"
      aria-disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (armed && !pending) return;
        e.preventDefault();
        setArmed(true);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !armed) return;
        e.stopPropagation();
        setArmed(false);
      }}
      className={`inline-grid min-h-11 place-items-center rounded-block border-2 border-danger px-5 py-2 text-center text-label transition-colors ${armed ? "bg-danger text-white" : "bg-white text-danger"}`}
    >
      {face(label, !armed && !pending)}
      {face(confirmLabel, armed && !pending)}
      {face("Excluindo…", pending)}
    </button>
  );
}
