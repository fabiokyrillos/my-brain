"use client";

import { useEffect } from "react";

/** Keeps the latest message in view: on load, and whenever the number of messages changes (after a send). */
export function ScrollToLatest({ count }: { count: number }) {
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [count]);
  return null;
}
