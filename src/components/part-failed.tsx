"use client";

import { type ErrorInfo, catchError } from "next/error";
import { useEffect, useTransition } from "react";
import { Lost } from "./lost";

function Fallen({ what, safe }: { what: string; safe?: string }, { error, retry }: ErrorInfo) {
  const [pending, start] = useTransition();
  useEffect(() => console.error(error), [error]);
  return (
    <Lost what={what} pending={pending} onRetry={() => start(() => retry())}>
      {safe}
    </Lost>
  );
}

/** What stands in the place of a part of a page that could not be read: the rest of the page stays. */
export const PartFailed = catchError(Fallen);
