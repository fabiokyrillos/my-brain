"use client";

import { useState } from "react";

/** What was chosen in each list, by its name, for as long as the app is open. Written only by a press, so the server never has any. */
const kept = new Map<string, unknown>();

/** A state that the way back finds as it was left: the order of a list, how its amounts are said. Nothing of it is in the address or on the server, and it is gone when the app is closed. */
export function useKeptChoice<T>(name: string, first: T): [T, (next: T) => void] {
  const [now, set] = useState<T>(() => (kept.has(name) ? (kept.get(name) as T) : first));
  return [
    now,
    (next) => {
      kept.set(name, next);
      set(next);
    },
  ];
}
