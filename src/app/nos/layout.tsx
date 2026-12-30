"use client";

import { useSearchParams } from "next/navigation";
import { Fragment } from "react";
import { thingOf } from "@/lib/moves";

/**
 * A trip, a city, a place or a tip is another page of Nós, though only what follows the "?" says so: the router, which
 * does not look at that, would leave the list on the screen until the server answers. With a key for each, `loading.tsx` is there at the press.
 */
export default function UsLayout({ children }: { children: React.ReactNode }) {
  return <Fragment key={thingOf(useSearchParams())}>{children}</Fragment>;
}
