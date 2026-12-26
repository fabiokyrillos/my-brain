import { Suspense } from "react";
import { type Act, ActsProvider } from "./acts";
import { Frame } from "./done-line";
import { layout } from "./page-head";
import { PendingCount } from "./pending-count";
import { Kept } from "./reread";
import type { Opens as Opening } from "./sheet";

export { PageHead, RootButtons } from "./page-head";

/**
 * The wrapper of every page: width, gutters, the gaps between sections, the room for the bar, and the line that says
 * what was just done. `act`: the link that creates what the page is about, the pill at the foot of a phone and the
 * first button at the top of a computer; a control that opens a sheet says it by itself (`dock`). Every page counts what is behind the bell.
 */
export function Page({ children, act }: { children: React.ReactNode; act?: Act }) {
  return (
    <ActsProvider main={act}>
      <Frame className={layout}>
        {children}
        <Suspense>
          <PendingCount />
        </Suspense>
        <Kept at={new Date().toISOString()} />
      </Frame>
    </ActsProvider>
  );
}

/** A control of a block and the form that it opens, in a sheet. */
export type Opens = Opening & { form: React.ReactNode };
