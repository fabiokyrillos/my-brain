import { Page, PageHead } from "./page";

const shape = "rounded-full bg-line";

/** What a page shows while it is on its way: its name and tabs at once, then grey blocks in the shape of what comes. */
export function PageLoading({ title, page, tabs, blocks }: { title: string; page: string; tabs?: React.ReactNode; blocks: number[] }) {
  return (
    <Page>
      <PageHead title={title} />
      {tabs}
      <Shapes page={page} blocks={blocks} />
    </Page>
  );
}

/** `blocks`: how many rows each block will have; 0 stands for one large figure. */
export function Shapes({ page, blocks }: { page: string; blocks: number[] }) {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Carregando {page}…</span>
      {blocks.map((rows, i) => (
        <div key={i} aria-hidden className="flex flex-col gap-4 rounded-block bg-surface p-4">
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
