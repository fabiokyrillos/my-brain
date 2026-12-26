import { layout, PageHead } from "./page-head";
import { waysAtFoot, waysInHead } from "./ways";
import { Shapes } from "./shapes";

/**
 * What a page shows while it is on its way: its name and tabs at once (`head`, when the name is only known with the address), then
 * the shapes of what comes (`shapes.tsx`), and the actions of the frame (`ways`), so that nothing of it moves. Not a `Page`: it has nothing to say or undo,
 * and the 404 is built ahead with it, when there is no address to read.
 */
export function PageLoading({ title = "", head, back, root, page, tabs, ways, children }: { title?: string; head?: React.ReactNode; back?: React.ReactNode; root?: boolean; page: string; tabs?: React.ReactNode; ways?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main id="conteudo" className={layout}>
      {head ?? (
        <PageHead title={title} back={back} root={root}>
          {ways ? <div className={waysInHead}>{ways}</div> : null}
        </PageHead>
      )}
      {tabs}
      <Shapes page={page}>{children}</Shapes>
      {ways ? (
        <div data-strip className="sticky bottom-(--bar) z-strip -mx-(--gutter) mt-auto lg:hidden">
          <div className="border-t border-line bg-card px-(--gutter) py-2.5">
            <div className={waysAtFoot}>{ways}</div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

/** In the place of a name that only the page knows. */
export const NameToCome = () => (
  <>
    <span className="sr-only">Carregando…</span>
    <span aria-hidden data-late className="inline-block h-6 w-48 max-w-full rounded-full bg-well" />
  </>
);
