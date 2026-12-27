"use client";

import { useFormStatus } from "react-dom";
import { type ButtonKind, button } from "./button";
import { Spinner } from "./icons";
import { useWholeSheet } from "./sheet";

type Look = { children: React.ReactNode; kind?: ButtonKind; waiting?: string; className?: string };

/**
 * A button of something that takes a while. While it waits it keeps its name, or says `waiting`, and shows that it is
 * working. It is not `disabled` then, which would drop the keyboard's focus: a second press does nothing.
 */
export function WorkButton({
  pending,
  children,
  kind = "secondary",
  waiting,
  className = "",
  onClick,
  type = "button",
  disabled,
  expanded,
  ref,
}: Look & { pending: boolean; /** It opens something in place. */ expanded?: boolean; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-disabled={pending}
      aria-busy={pending}
      aria-expanded={expanded}
      onClick={(e) => (pending ? e.preventDefault() : onClick?.())}
      className={`${button[kind]} ${className}`}
    >
      {pending ? <Spinner /> : null}
      {pending && waiting ? waiting : children}
    </button>
  );
}

/** Sends its form. In the foot of a sheet it is the main action. */
export function SubmitButton(look: Look) {
  const { pending } = useFormStatus();
  const whole = useWholeSheet();
  return <WorkButton kind={whole ? "primary" : undefined} {...look} type="submit" pending={pending} />;
}
