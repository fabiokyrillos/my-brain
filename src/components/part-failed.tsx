"use client";

import { type ErrorInfo, catchError } from "next/error";
import { useEffect, useRef, useTransition } from "react";
import { Lost } from "./lost";

/** `at`: the stamp of the reading of the page. The framework forgets a failure only on another route: a filter, or the page read again, brings a new reading, which is then shown. */
function Fallen({ what, safe, at }: { what: string; safe?: string; at: number }, { error, retry, reset }: ErrorInfo) {
  const [pending, start] = useTransition();
  const failed = useRef(at);
  useEffect(() => {
    if (failed.current !== at) reset();
  }, [at, reset]);
  useEffect(() => console.error(error), [error]);
  return (
    <Lost what={what} pending={pending} onRetry={() => start(() => retry())}>
      {safe}
    </Lost>
  );
}

/** What stands in the place of a part of a page that could not be read: the rest of the page stays. */
export const PartFailed = catchError(Fallen);
