"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { button } from "./button";
import { iconButton } from "./icon-button";
import { Icon, Spinner } from "./icons";

/**
 * What deletes, everywhere: a bin and its words, which need a second press (no browser dialogs). After the first it is
 * armed, filled with the colour of what deletes, and stays so for as long as the person needs: it is let go by a press
 * anywhere else, by the keyboard leaving it, or by Escape. In a form of its own it sends the form; with `onConfirm` it
 * stands in any other place, and `pending` says that it works.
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

  const box = useRef<HTMLButtonElement>(null);
  /** A finger or a mouse is down somewhere: what it presses is let go of only once its press is done, so that nothing moves under it. */
  const down = useRef(false);
  useEffect(() => {
    if (!armed) return;
    const press = () => {
      down.current = true;
    };
    const lift = () => {
      down.current = false;
    };
    const elsewhere = (e: MouseEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      setArmed(false);
      onArm?.(false);
    };
    const heard = [["pointerdown", press], ["pointerup", lift], ["pointercancel", lift], ["click", elsewhere]] as const;
    for (const [what, does] of heard) document.addEventListener(what, does as EventListener, true);
    return () => {
      for (const [what, does] of heard) document.removeEventListener(what, does as EventListener, true);
    };
  }, [armed, onArm]);

  return (
    <>
      <button
        ref={box}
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
        // Another window in front takes the focus for a while, and the button keeps its place.
        onBlur={(e) => armed && !down.current && document.activeElement !== e.currentTarget && arm(false)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !armed) return;
          // Only the second press is given up, not what the button is in.
          e.preventDefault();
          e.stopPropagation();
          arm(false);
        }}
        aria-label={bare ? bin : undefined}
        className={`${bare ? `${iconButton.bare} text-danger` : armed && !busy ? button.armed : button.danger} ${className}`}
      >
        {busy ? <Spinner size={16} /> : <Icon name="bin" size={bare ? 20 : 18} />}
        {bare ? null : <span className="min-w-0">{busy ? "Excluindo…" : armed ? confirmLabel : label}</span>}
      </button>
      <span role="status" className="sr-only">
        {armed && !busy ? `${confirmLabel}? Aperte de novo para confirmar. Para desistir, saia do botão ou aperte Esc.` : ""}
      </span>
    </>
  );
}
