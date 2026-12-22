"use client";

import { useLinkStatus } from "next/link";

/** Inside a `relative` link: a line under its name while the page it leads to is on its way. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`absolute inset-x-4 bottom-1 h-0.5 rounded-full bg-current transition-opacity ${pending ? "opacity-100" : "opacity-0"}`} />;
}
