"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Lost } from "./lost";

/** In the place of what a page could not read, and says by itself: what it was (`children`), what is `safe`, and "Tentar de novo", which reads the page again. Never "nothing" for a read that failed. `quiet`: in one line. */
export function Unread({ safe, quiet, children }: { safe?: string; quiet?: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Lost quiet={quiet} what={children} pending={pending} onRetry={() => start(() => router.refresh())}>
      {safe}
    </Lost>
  );
}
