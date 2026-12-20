"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/** A submit button that needs a second tap, shown in the page itself (no browser dialogs). */
export function ConfirmButton({ label = "Excluir", confirmLabel = "Toque de novo para excluir" }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!armed) {
          e.preventDefault();
          setArmed(true);
        }
      }}
      className={`rounded-md px-3 py-1.5 text-sm ${armed ? "bg-red-700 text-white" : "border border-red-300 text-red-700"}`}
    >
      {pending ? "Excluindo…" : armed ? confirmLabel : label}
    </button>
  );
}
