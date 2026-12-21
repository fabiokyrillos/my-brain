"use client";

import { useActionState } from "react";

/** A form whose server action may answer with one line for the person ("já está na lista"), shown under its fields. */
export function NoticeForm({
  action,
  className,
  children,
}: {
  action: (previous: string | null, formData: FormData) => Promise<string | null>;
  className?: string;
  children: React.ReactNode;
}) {
  const [notice, run] = useActionState(action, null);
  return (
    <form action={run} className={className}>
      {children}
      {notice ? (
        <p role="status" className="w-full text-sm text-amber-800">
          {notice}
        </p>
      ) : null}
    </form>
  );
}
