"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { button } from "./button";
import { Icon, Spinner } from "./icons";

/**
 * What deletes, everywhere: quiet text with a bin, which needs a second press within four seconds (no browser dialogs).
 * In a form of its own it sends the form; with `onConfirm` it stands in any other place, and `pending` says that it works.
 */
export function ConfirmButton({
  label = "Excluir",
  confirmLabel = "Confirmar exclusão",
  onConfirm,
  pending = false,
  onArm,
  bin,
  className = "",
}: {
  label?: string;
  confirmLabel?: string;
  onConfirm?: () => void;
  pending?: boolean;
  /** Told when the first press waits for the second, and when it no longer does. */
  onArm?: (armed: boolean) => void;
  /** At the end of a row: only the bin until the first press, with this name. */
  bin?: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const { pending: sending } = useFormStatus();
  const busy = onConfirm ? pending : sending;
  const bare = bin !== undefined && !busy && !armed;
  const arm = (on: boolean) => {
    setArmed(on);
    onArm?.(on);
  };

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => {
      setArmed(false);
      onArm?.(false);
    }, 4000);
    return () => clearTimeout(t);
  }, [armed, onArm]);

  return (
    <button
      type={onConfirm ? "button" : "submit"}
      aria-disabled={busy}
      aria-busy={busy}
      onClick={(e) => {
        if (busy || !armed) {
          e.preventDefault();
          if (!busy) arm(true);
          return;
        }
        if (!onConfirm) return;
        arm(false);
        onConfirm();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !armed) return;
        // Only the second press is given up, not what the button is in.
        e.preventDefault();
        e.stopPropagation();
        arm(false);
      }}
      aria-label={bare ? bin : undefined}
      className={`${bare ? "grid size-11 place-items-center rounded-full" : `${button.text} text-left`} cursor-pointer text-danger ${className}`}
    >
      {busy ? <Spinner size={16} /> : <Icon name="bin" size={bare ? 20 : 18} />}
      {bare ? null : <span className="min-w-0">{busy ? "Excluindo…" : armed ? confirmLabel : label}</span>}
    </button>
  );
}
