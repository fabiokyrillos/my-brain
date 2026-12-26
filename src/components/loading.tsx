import type { Act } from "./acts";
import { layout, PageHead } from "./page-head";
import { Pill, pillRoom } from "./pill";
import { Shapes } from "./shapes";

/**
 * What a page shows while it is on its way: its name and tabs at once (`head`, when the name is only known with the address), then
 * the shapes of what comes (`shapes.tsx`), and the actions of the frame (`act`, `more`, and `children` of the head, `ways`), so that nothing of it moves. Not a `Page`: it has nothing to say or undo,
 * and the 404 is built ahead with it, when there is no address to read.
 */
export function PageLoading({ title = "", head, back, root, page, tabs, act, more, ways, children }: { title?: string; head?: React.ReactNode; back?: React.ReactNode; root?: boolean; page: string; tabs?: React.ReactNode; act?: Act; more?: Act[]; ways?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main id="conteudo" className={layout}>
      {head ?? (
        <PageHead title={title} back={back} root={root} more={more}>
          {ways}
        </PageHead>
      )}
      {tabs}
      <Shapes page={page}>{children}</Shapes>
      {act ? (
        <div className="pointer-events-none sticky bottom-(--bar) z-strip -mx-(--gutter) mt-auto">
          <div className={pillRoom}>
            <Pill act={act} />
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
