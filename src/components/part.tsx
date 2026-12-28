import { Suspense } from "react";
import { PartFailed } from "./part-failed";

/** Starts a read that a part of the page will wait for, before what the page itself waits for. When it fails, it is the part that says so. */
export function early<T>(read: Promise<T>): Promise<T> {
  read.catch(() => {});
  return read;
}

/**
 * A part of a page that is there when what it `read`s has come, in the place that `waiting` keeps for it, and that may
 * fail alone: `what` did not come, in words, or `failed`, what stands in its place then. A part that may be nothing at all has nothing to keep a place with: the page
 * waits for its read too (`Promise.allSettled`), so that nothing moves, and it only fails alone.
 */
export function Part<T>({ what, safe, failed, waiting = null, read, children }: { what: string; safe?: string; failed?: React.ReactNode; waiting?: React.ReactNode; read: Promise<T>; children: (value: T) => React.ReactNode }) {
  return (
    <PartFailed what={what} safe={safe} failed={failed} at={new Date().getTime()}>
      <Suspense fallback={waiting}>
        <Come read={read}>{children}</Come>
      </Suspense>
    </PartFailed>
  );
}

async function Come<T>({ read, children }: { read: Promise<T>; children: (value: T) => React.ReactNode }) {
  return children(await read);
}
