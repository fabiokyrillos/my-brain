import { Suspense } from "react";
import { Frame } from "./done-line";
import { layout } from "./page-head";
import { PendingCount } from "./pending-count";
import { Kept } from "./reread";
import type { Opens as Opening } from "./sheet";

export { PageHead, RootButtons } from "./page-head";

/**
 * The wrapper of every page: width, gutters, the gaps between sections, the room for the bar, and the line that says
 * what was just done. `strip`: what goes in the action strip of a phone. Every page counts what is behind the bell.
 */
export function Page({ children, strip }: { children: React.ReactNode; strip?: React.ReactNode }) {
  return (
    <Frame strip={strip} className={layout}>
      {children}
      <Suspense>
        <PendingCount />
      </Suspense>
      <Kept at={new Date().toISOString()} />
    </Frame>
  );
}

/** A control of a block and the form that it opens, in a sheet. */
export type Opens = Opening & { form: React.ReactNode };
