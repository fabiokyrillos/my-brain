import { Suspense } from "react";
import { Frame } from "./done-line";
import { layout } from "./page-head";
import { PendingCount } from "./pending-count";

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
    </Frame>
  );
}

/** A control of a block that opens a form right under it. `wide`: on a computer the form is always open. `main`: the main action of the page. `open`: an address opened it. */
export type Opens = { label: string; form: React.ReactNode; wide?: boolean; main?: boolean; open?: boolean };
