"use client";

import { useFormStatus } from "react-dom";
import { type ButtonKind, button } from "./button";
import { Spinner } from "./icons";

/**
 * Sends its form. While it waits it keeps its name, or says `waiting`, and shows that it is working. It is not
 * `disabled` then, which would drop the keyboard's focus: a second press does nothing.
 */
export function SubmitButton({ children, kind = "secondary", waiting, className = "" }: { children: React.ReactNode; kind?: ButtonKind; waiting?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" aria-disabled={pending} aria-busy={pending} onClick={(e) => pending && e.preventDefault()} className={`${button[kind]} ${className}`}>
      {pending ? <Spinner /> : null}
      {pending && waiting ? waiting : children}
    </button>
  );
}
