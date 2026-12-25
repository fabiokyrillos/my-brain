"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Notice } from "./notice";
import { WorkButton } from "./submit-button";

/** In the place of what could not be read: what it was, and "Tentar de novo", which reads the page again. Never "nothing" for a read that failed. */
export function Unread({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice kind="danger" role="alert">
        {children}
      </Notice>
      <WorkButton pending={pending} onClick={() => start(() => router.refresh())}>
        Tentar de novo
      </WorkButton>
    </div>
  );
}
