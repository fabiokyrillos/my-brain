"use client";

import { usePathname, useSearchParams } from "next/navigation";

/** The address of the page, for what the page has whole and shows in another way by itself: nothing is asked of the server. `to`: the same address with some of it changed, "" for what leaves it. */
export function useHere() {
  const [path, params] = [usePathname(), useSearchParams()];
  const to = (more: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(more)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    return next.size > 0 ? `${path}?${next}` : path;
  };
  return { params, to };
}
