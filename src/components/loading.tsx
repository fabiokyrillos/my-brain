import { layout, PageHead } from "./page-head";

const shape = "rounded-full bg-line";

/**
 * What a page shows while it is on its way: its name and tabs at once (`head`, when the name is only known with the address), then grey blocks in the shape of what comes. Not a
 * `Page`: it has nothing to say or undo, and the 404 is built ahead with it, when there is no address to read.
 */
export function PageLoading({ title = "", head, back, root, page, tabs, blocks, columns, full }: { title?: string; head?: React.ReactNode; back?: React.ReactNode; root?: boolean; page: string; tabs?: React.ReactNode; blocks: number[]; columns?: boolean; full?: number }) {
  return (
    <main id="conteudo" className={layout}>
      {head ?? <PageHead title={title} back={back} root={root} />}
      {tabs}
      <Shapes page={page} blocks={blocks} columns={columns} full={full} />
    </main>
  );
}

/** In the place of a name that only the page knows. */
export const NameToCome = () => (
  <>
    <span className="sr-only">Carregando…</span>
    <span aria-hidden className={`inline-block h-6 w-48 max-w-full ${shape}`} />
  </>
);

/** `blocks`: how many rows each block will have; 0 stands for one large figure. `columns`: two of them on a computer, where the block number `full` takes both. */
export function Shapes({ page, blocks, columns = false, full = blocks.indexOf(0) }: { page: string; blocks: number[]; columns?: boolean; full?: number }) {
  return (
    <div role="status" className={`flex flex-col gap-6 ${columns ? "wide:grid wide:grid-cols-2 wide:items-start" : ""}`}>
      <span className="sr-only">Carregando {page}…</span>
      {blocks.map((rows, i) => (
        <div key={i} aria-hidden className={`flex flex-col gap-4 rounded-block bg-surface p-4 ${i === full ? "wide:col-span-2" : ""}`}>
          <span className={`h-5 w-32 ${shape}`} />
          {rows === 0 ? <span className={`h-10 w-52 ${shape}`} /> : null}
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex min-h-9 items-center gap-3">
              <span className={`size-7 shrink-0 ${shape}`} />
              <span className={`h-4 ${row % 2 ? "w-1/2" : "w-2/3"} ${shape}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
