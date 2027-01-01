import { type Ground, Surface } from "./surface";

/** The parts of what a page shows while it is on its way: each has the place and the size of the part that comes, and says nothing. `Shapes` holds them. */
const TONES: Partial<Record<Ground, string>> = { panel: "bg-on-night/20", paper: "bg-ink/10", today: "bg-ink/10" };
const each = (n: number) => Array.from({ length: n }, (_, i) => i);

/** One bar, as a word or a control would be. */
const Bar = ({ className, tone = "bg-well" }: { className: string; tone?: string }) => <span className={`block max-w-full rounded-full ${tone} ${className}`} />;

/** Not before 150 ms, so that what comes at once does not blink (`data-late` in globals.css). `page`: what is on its way, for a screen reader. */
export function Shapes({ page, children }: { page: string; children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-section">
      <span className="sr-only">Carregando {page}…</span>
      <div aria-hidden data-late data-waiting className="flex min-w-0 flex-col gap-section">
        {children}
      </div>
    </div>
  );
}

/** The same for one part of a page that is already there. */
export const PartShapes = ({ children }: { children: React.ReactNode }) => (
  <div aria-hidden data-late data-waiting className="flex min-w-0 flex-col gap-section">
    {children}
  </div>
);

/** The heading of a block, with its control at the right. */
const Heading = ({ control = false }: { control?: boolean }) => (
  <div className="flex min-h-control items-center justify-between gap-3">
    <Bar className="h-5 w-32" />
    {control ? <Bar className="h-control w-28" /> : null}
  </div>
);

const LEADS = { none: null, disc: "size-7 rounded-full", ring: "size-10.5 rounded-full", tile: "size-10 rounded-field", day: "h-8 w-9 rounded-field" };

/** A list: its heading, then its rows, with what stands before each and, with `amount`, at its end. */
export function RowsShape({ rows, lead = "none", amount = false, bars = false, control = false, head = true, small = false, on = "ground" }: { rows: number; lead?: keyof typeof LEADS; amount?: boolean; bars?: boolean; control?: boolean; head?: boolean; small?: boolean; on?: Ground }) {
  return (
    <Surface on={on} className="flex min-w-0 flex-col gap-2">
      {small ? <Bar className="h-3 w-24" /> : head ? <Heading control={control} /> : null}
      <div className="divide-y divide-line">
        {each(rows).map((row) => (
          <div key={row} className="flex min-h-row items-center gap-3 py-2 desk:py-1.5">
            {LEADS[lead] ? <span className={`shrink-0 bg-well ${LEADS[lead]}`} /> : null}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Bar className={`h-3.5 ${row % 2 ? "w-1/2" : "w-2/3"}`} />
              <Bar className={bars ? "h-2 w-full" : "h-2.5 w-1/3"} />
            </div>
            {amount ? <Bar className="h-3.5 w-20 shrink-0" /> : null}
          </div>
        ))}
      </div>
    </Surface>
  );
}

/** All the photos of a trip: the line over them, with its control, then their squares. */
export const SquaresShape = ({ squares }: { squares: number }) => (
  <div className="flex min-w-0 flex-col gap-3">
    <div className="flex min-h-control items-center justify-between gap-3">
      <Bar className="h-3 w-28" />
      <Bar className="h-control w-28" />
    </div>
    <div className="grid grid-cols-3 gap-2 @min-[46rem]/page:grid-cols-5 @min-[63rem]/page:grid-cols-6">
      {each(squares).map((i) => (
        <span key={i} className="block aspect-square rounded-field bg-well" />
      ))}
    </div>
  </div>
);

/** The list of a phone by day: the name of a day and what it adds up to, then its rows. */
export const DaysShape = ({ rows }: { rows: number }) => (
  <div className="flex flex-col desk:hidden">
    <div className="flex min-h-9 items-center justify-between gap-3">
      <Bar className="h-3 w-40" />
      <Bar className="h-3 w-20" />
    </div>
    <div className="divide-y divide-line">
      {each(rows).map((row) => (
        <div key={row} className="flex min-h-14 items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Bar className={`h-3.5 ${row % 2 ? "w-1/2" : "w-2/3"}`} />
            <Bar className="h-2.5 w-2/5" />
          </div>
          <Bar className="h-3.5 w-20 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

/** The table of a computer: its heads, then rows of one line. `top`: what stands over it too, the search with the views and the line of the totals. */
export const TableShape = ({ rows, top = false }: { rows: number; top?: boolean }) => (
  <div className="flex flex-col gap-2 phone:hidden">
    {top ? (
      <>
        <div className="flex items-center gap-6">
          <span className="block h-control flex-1 rounded-full border border-line bg-card" />
          <Bar className="h-control w-80" />
        </div>
        <div className="flex h-control items-center gap-6">
          <Bar className="h-4 w-44" />
          <Bar className="h-4 w-44" />
        </div>
      </>
    ) : null}
    <div className="divide-y divide-line">
      {each(rows + 1).map((row) => (
        <div key={row} className="flex h-9 items-center gap-4 px-2">
          <Bar className="h-3 w-12 shrink-0" />
          <span className="flex-1">
            <Bar className={`h-3 ${row % 2 ? "w-1/3" : "w-1/2"}`} />
          </span>
          <Bar className="h-3 w-28 shrink-0" />
          <Bar className="h-3 w-20 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

/** The top of that list: the search with its round button, the period with what it holds, the two figures, and the views. */
export const ListTopShape = () => (
  <div className="flex flex-col gap-3 desk:hidden">
    <div className="flex gap-2">
      <span className="block h-field flex-1 rounded-full border border-line bg-card" />
      <span className="block size-field shrink-0 rounded-full border border-line bg-card" />
    </div>
    <div className="flex items-center justify-between gap-3">
      <Bar className="h-control w-44" />
      <Bar className="h-3 w-32" />
    </div>
    <div className="grid grid-cols-2 gap-4">
      {each(2).map((i) => (
        <div key={i} className="flex flex-col gap-1.5 py-0.5">
          <Bar className="h-2.5 w-16" />
          <Bar className="h-5 w-32" />
        </div>
      ))}
    </div>
    <Bar className="h-11 w-full" />
  </div>
);

/** Figures on a card: one under the other, or `beside` each other; `under`: with a quiet one at the foot. */
export function FiguresShape({ figures = 1, beside = false, under = false }: { figures?: number; beside?: boolean; under?: boolean }) {
  return (
    <Surface className="flex min-w-0 flex-col gap-3">
      <div className={beside ? "grid grid-cols-2 gap-4" : "flex flex-col gap-4"}>
        {each(figures).map((i) => (
          <div key={i} className="flex min-w-0 flex-col gap-2 py-1">
            <Bar className="h-2.5 w-24" />
            <Bar className={beside ? "h-6 w-28" : "h-8 w-52"} />
            <Bar className="h-2.5 w-20" />
          </div>
        ))}
      </div>
      {under ? <span className="block h-16 rounded-field bg-sunken" /> : null}
    </Surface>
  );
}

/** The one figure that a page opens with, on its panel, with the sentence, the bar and the way on under it. */
export const PanelShape = () => (
  <Surface on="panel" className="flex min-w-0 flex-col gap-3">
    <Bar tone={TONES.panel} className="h-2.5 w-40" />
    <Bar tone={TONES.panel} className="h-11 w-60" />
    <Bar tone={TONES.panel} className="h-3.5 w-full" />
    <Bar tone={TONES.panel} className="h-3.5 w-2/3" />
    <Bar tone={TONES.panel} className="h-2 w-full" />
    <Bar tone={TONES.panel} className="h-3 w-40" />
    <Bar tone={TONES.panel} className="h-3 w-36" />
    <Bar tone={TONES.panel} className="my-3 h-3 w-36" />
  </Surface>
);

/** The panel of a month: its name between the arrows, which only a phone has there, the words, the amount and the two bars. */
export const MonthPanelShape = () => (
  <Surface on="panel" room="px-5 pt-5 pb-5" className="flex min-w-0 flex-col gap-3">
    <Bar tone={TONES.panel} className="mx-auto mb-1 h-3.5 w-28 desk:hidden" />
    <Bar tone={TONES.panel} className="h-2.5 w-40" />
    <Bar tone={TONES.panel} className="h-10 w-52" />
    <Bar tone={TONES.panel} className="mt-1 h-3.5 w-full" />
    <Bar tone={TONES.panel} className="h-3.5 w-full" />
  </Surface>
);

/** The panel of the months ahead of a phone: the words, the amount and the small bars. */
export const BarsPanelShape = () => (
  <Surface on="panel" room="px-4.5 pt-4.5 pb-4" className="flex min-w-0 flex-col gap-3">
    <Bar tone={TONES.panel} className="h-3.5 w-48" />
    <Bar tone={TONES.panel} className="mb-1 h-9 w-52" />
    <span className="flex h-28 items-end gap-1">
      {[...HEIGHTS, ...HEIGHTS.slice(0, 4)].map((height, i) => (
        <span key={i} className={`flex-1 rounded-field ${TONES.panel} ${height}`} />
      ))}
    </span>
  </Surface>
);

/** "Para onde foi" as a map: its head, the label with the button beside it, and the blocks. */
export const MapShape = () => (
  <div className="flex min-w-0 flex-col gap-2">
    <Heading control />
    <div className="flex h-control items-center">
      <Bar className="h-8 w-48" />
    </div>
    <div className="grid h-67.5 grid-cols-3 grid-rows-3 gap-1.25 desk:h-85">
      {each(3).flatMap((row) => [<span key={`${row}a`} className={`rounded-card bg-well ${row === 2 ? "" : "col-span-2"}`} />, <span key={`${row}b`} className={`rounded-card bg-well ${row === 2 ? "col-span-2" : ""}`} />])}
    </div>
  </div>
);

/** "Mês a mês": its head and its bars. */
export const BarsShape = () => (
  <div className="flex min-w-0 flex-col gap-2">
    <Heading control />
    <Plot className="h-28" />
  </div>
);

const HEIGHTS = ["h-full", "h-4/5", "h-3/5", "h-3/4", "h-2/5", "h-1/2", "h-1/3", "h-2/3"];
/** The columns of a chart on their way. */
const Plot = ({ className }: { className: string }) => (
  <div className={`flex items-end gap-2 ${className}`}>
    {HEIGHTS.map((height) => (
      <span key={height} className={`flex-1 rounded-t-field bg-well ${height}`} />
    ))}
  </div>
);

/** A chart on its card: its name, the plot, and the figure of the chosen column. */
export const ChartShape = () => (
  <Surface className="flex min-w-0 flex-col gap-4">
    <Bar className="h-5 w-44" />
    <Plot className="h-36" />
    <span className="block h-16 rounded-field bg-sunken" />
  </Surface>
);

/** The same with the chosen month at the right, as the card of a computer has it. */
export const BesideShape = () => (
  <div className="grid grid-cols-[minmax(0,1fr)_30%] gap-6">
    <Plot className="mt-5 h-44" />
    <div className="flex flex-col gap-3">
      <Bar className="h-4 w-36" />
      <Bar className="h-6 w-40" />
      <Bar className="h-3 w-full" />
      <Bar className="h-3 w-full" />
    </div>
  </div>
);

/** The card of the months ahead, with its two views, and the two tables under it: "Compromissos" on a computer. */
export const CommitmentsShape = () => (
  <>
    <Surface className="flex min-w-0 flex-col gap-3 untabled:hidden">
      <Heading control />
      <BesideShape />
    </Surface>
    <div className="flex min-w-0 flex-col gap-section paired:grid paired:grid-cols-2 paired:items-start paired:gap-x-8 untabled:hidden">
      {each(2).map((i) => (
        <div key={i} className="flex min-w-0 flex-col gap-2">
          <Heading control />
          <TableShape rows={8} />
        </div>
      ))}
    </div>
  </>
);

/** What is known by its picture: cards with one at the left, or `tiles` with one above. */
export function CardsShape({ cards, tiles = false, head = true }: { cards: number; tiles?: boolean; head?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {head ? <Heading control /> : null}
      {tiles ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 @min-[46rem]/page:grid-cols-3 @min-[63rem]/page:grid-cols-4">
          {each(cards).map((i) => (
            <div key={i} className="flex min-w-0 flex-col gap-2">
              <span className="block aspect-4/3 rounded-card bg-well" />
              <Bar className="h-4 w-2/3" />
              <Bar className="h-2.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 @min-[46rem]/page:grid-cols-2 @min-[63rem]/page:grid-cols-3">
          {each(cards).map((i) => (
            <Surface key={i} room="p-2" className="flex min-w-0 items-start gap-3">
              <span className="block size-22 shrink-0 rounded-field bg-well" />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5 py-2">
                <Bar className="h-4 w-3/4" />
                <Bar className="h-2.5 w-1/2" />
                <Bar className="h-2.5 w-2/3" />
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}

/** The one picture or map of a page, across it. */
export const PictureShape = ({ map = false }: { map?: boolean }) => <span className={`block w-full rounded-card bg-well ${map ? "h-96" : "aspect-16/9 max-h-80"}`} />;

/** Papers that someone wrote. */
export const PapersShape = ({ papers }: { papers: number }) => (
  <div className="grid gap-4 wide:grid-cols-2">
    {each(papers).map((i) => (
      <Surface key={i} on="paper" className="flex min-w-0 flex-col gap-3">
        <Bar tone={TONES.paper} className="h-2.5 w-28" />
        <Bar tone={TONES.paper} className="h-5 w-4/5" />
        <Bar tone={TONES.paper} className="h-3.5 w-3/5" />
      </Surface>
    ))}
  </div>
);

/** A line that is a control as wide as the page: a search, tabs of a second level, a step from month to month, two years to choose. */
export const LineShape = ({ look }: { look: "search" | "segments" | "years" }) =>
  look === "years" ? (
    <div className="flex min-h-field items-center gap-3 desk:hidden">
      <Bar className="h-field w-24" />
      <Bar className="h-3 w-24" />
      <Bar className="h-field w-24" />
    </div>
  ) : look === "search" ? (
    <span className="block h-field w-full rounded-field border border-line bg-card" />
  ) : (
    <Bar className="h-13 w-full desk:h-10 wide:w-96" />
  );

/** The first fields of a form. */
export const FormShape = ({ fields, tall = false }: { fields: number; tall?: boolean }) => (
  <div className="flex max-w-2xl min-w-0 flex-col gap-4">
    {tall ? <span className="block h-40 rounded-field border border-line bg-card" /> : null}
    {each(fields).map((i) => (
      <div key={i} className="flex flex-col gap-2">
        <Bar className="h-3 w-24" />
        <span className="block h-field rounded-field border border-line bg-card" />
      </div>
    ))}
  </div>
);

/** Where a file is chosen: its button, and a line under it. */
export const DropShape = () => (
  <Surface on="drop" className="flex flex-col items-center gap-3 py-6">
    <Bar className="h-control w-44" />
    <Bar className="h-3 w-64" />
  </Surface>
);

/** A few lines of text, before what they are about. */
export const TextShape = ({ lines = 2 }: { lines?: number }) => (
  <div className="flex max-w-prose flex-col gap-2.5 py-1">
    {each(lines).map((i) => (
      <Bar key={i} className={`h-3.5 ${i === lines - 1 ? "w-1/2" : "w-full"}`} />
    ))}
  </div>
);

/** The versions of the app. */
export const ReleasesShape = () => (
  <div className="flex flex-col gap-3">
    {each(3).map((i) => (
      <Surface key={i} className="flex min-w-0 flex-col gap-3">
        <Bar className="h-5 w-40" />
        <Bar className="h-3.5 w-1/2" />
        <Bar className="h-3.5 w-11/12" />
        <Bar className="h-3.5 w-3/4" />
      </Surface>
    ))}
  </div>
);

/** The strip of the seven days and the list of one: Hoje and "Tarefas". */
export const WeekShape = ({ rows }: { rows: number }) => (
  <div className="flex min-w-0 flex-col gap-2.5">
    <div className="flex gap-0.5 desk:gap-1.5">
      {each(7).map((i) => (
        <span key={i} className="flex h-16.5 max-w-15 min-w-0 flex-1 flex-col items-center justify-center gap-2">
          <Bar className="h-2.5 w-7" />
          <Bar className="h-4 w-5" />
        </span>
      ))}
    </div>
    <div className="divide-y divide-line">
      {each(rows).map((i) => (
        <div key={i} className="flex min-h-14 items-center gap-3">
          <span className="size-7 shrink-0 rounded-full bg-well" />
          <Bar className={`h-3.5 ${i % 2 ? "w-1/2" : "w-2/3"}`} />
        </div>
      ))}
    </div>
  </div>
);

/** The quiet lines under a list. */
export const QuietShape = ({ rows }: { rows: number }) => (
  <div className="divide-y divide-line border-y border-line">
    {each(rows).map((row) => (
      <div key={row} className="flex min-h-12 items-center">
        <Bar className={`h-3 ${row % 2 ? "w-32" : "w-44"}`} />
      </div>
    ))}
  </div>
);
