/**
 * The wrapper of every page: width, gutters, the gaps between sections, and the room for the bar.
 * `strip`: what goes in the action strip.
 */
export function Page({ children, strip }: { children: React.ReactNode; strip?: React.ReactNode }) {
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-6 pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] has-[>[data-strip]]:pb-(--bar) has-[>form>[data-strip]]:pb-(--bar) lg:max-w-2xl"
    >
      {children}
      {strip ? <ActionStrip>{strip}</ActionStrip> : null}
    </main>
  );
}

/** The top of a page: its name, and at most a small group of actions beside it. */
export function PageHead({ title, back, children }: { title: string; back?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col">
      {back}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}

/**
 * The main action of a page on a phone, in a white band right above the bar. It is sticky, not fixed: what comes
 * before it ends above it, whatever its height.
 */
export function ActionStrip({ children }: { children: React.ReactNode }) {
  return (
    <div data-strip className="sticky bottom-(--bar) z-10 -mx-4 mt-auto border-t border-line bg-white px-4 py-2.5">
      {children}
    </div>
  );
}
