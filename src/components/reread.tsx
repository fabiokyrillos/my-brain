"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { isDue, wasAway } from "@/lib/feedback";
import { hasUnsaved } from "./unsaved";

type Router = ReturnType<typeof useRouter>;

/** Reads the page again behind what it shows. Only when the server answers: asked with no network, the router would leave the page for the browser's own error. */
export async function reread(router: Router) {
  const answers = await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" }).then(
    (r) => r.ok,
    () => false,
  );
  if (answers) startTransition(() => router.refresh());
}

/** When each reading of a page was first shown, by its stamp. */
const shown = new Map<string, number>();

/** In every page: one that the browser had kept (`staleTimes` in next.config.ts) is shown as it was, and read again when it is no longer fresh. `at`: the stamp of this reading. */
export function Kept({ at }: { at: string }) {
  const router = useRouter();
  useEffect(() => {
    const now = Date.now();
    for (const [stamp, first] of shown) if (wasAway(first, now - 60_000)) shown.delete(stamp);
    if (isDue(shown.get(at), now)) void reread(router);
    if (!shown.has(at)) shown.set(at, now);
  }, [at, router]);
  return null;
}

const FIELDS = "input:not([type=checkbox], [type=radio], [type=button], [type=submit]), select, textarea, [contenteditable=true]";
/** Someone is writing, or has something open that was changed and not saved: the page waits. */
const isBusy = () => Boolean(document.activeElement?.matches(FIELDS)) || hasUnsaved(document.body);

/** Once in the app: back in sight after more than five minutes, its page is read again, at once or as soon as nobody is in a field. */
export function Awake() {
  const router = useRouter();
  useEffect(() => {
    let left = document.hidden ? Date.now() : null;
    let owed = false;
    const settle = () => {
      if (!owed || document.hidden || isBusy()) return;
      owed = false;
      void reread(router);
    };
    const turn = () => {
      if (document.hidden) {
        left = Date.now();
        return;
      }
      owed ||= wasAway(left, Date.now());
      left = null;
      settle();
    };
    // What the person leaves a field for (a button, another field) goes first.
    const later = () => {
      if (owed) setTimeout(settle, 500);
    };
    document.addEventListener("visibilitychange", turn);
    document.addEventListener("focusout", later);
    // The end of a dialog does not bubble.
    document.addEventListener("close", later, true);
    window.addEventListener("online", settle);
    return () => {
      document.removeEventListener("visibilitychange", turn);
      document.removeEventListener("focusout", later);
      document.removeEventListener("close", later, true);
      window.removeEventListener("online", settle);
    };
  }, [router]);
  return null;
}
