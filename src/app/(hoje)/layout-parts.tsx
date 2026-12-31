import { Surface } from "@/components/surface";
import { tile } from "../tile";

// How Hoje is laid out, for the page and for what stands in its place while it comes.

/** Over the foot of the night, where the paper has come up. One column on a phone: the days, then what is at the `side` of a computer, where the list has the wider one. */
export const TodayColumns = ({ side, children }: { side: React.ReactNode; children: React.ReactNode }) => (
  <div className="relative -mt-[calc(var(--spacing-section)+0.625rem)] flex flex-col gap-2.5 desk:-mt-[calc(var(--spacing-section)+0.25rem)] wide:grid wide:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] wide:items-start wide:gap-x-11">
    {children}
    <div className="flex min-w-0 flex-col gap-5 pb-2">{side}</div>
  </div>
);

/** The money and the trip side by side, or the only one of them in the whole row; one under the other on a very narrow page or with large text. */
export const Tiles = ({ children }: { children: React.ReactNode }) => <div className="grid gap-2.5 empty:hidden @min-[22rem]/page:auto-cols-fr @min-[22rem]/page:grid-flow-col">{children}</div>;

const bar = "block max-w-full rounded-full bg-well";

export const TileShape = () => (
  <Surface room={tile.room} className={`${tile.look} gap-2.5`}>
    <span className={`${bar} h-3 w-24`} />
    <span className={`${bar} h-5 w-32`} />
  </Surface>
);

export const PaperShape = () => (
  <Surface on="paper" room="p-3.5" className="flex min-h-17 items-start gap-2.5">
    <span className="size-6.5 shrink-0 rounded-full bg-ink/10" />
    <span className="flex flex-1 flex-col gap-2.5 pt-1">
      <span className="block h-3.5 w-full rounded-full bg-ink/10" />
      <span className="block h-3.5 w-1/2 rounded-full bg-ink/10" />
    </span>
  </Surface>
);

/** The strip of the days and the list of one. */
export const DaysShape = ({ rows }: { rows: number }) => (
  <div className="flex min-w-0 flex-col gap-2.5">
    <div className="flex gap-0.5 desk:gap-1.5">
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="flex h-16.5 max-w-15 min-w-0 flex-1 flex-col items-center justify-center gap-2">
          <span className={`${bar} h-2.5 w-7`} />
          <span className={`${bar} h-4 w-5`} />
        </span>
      ))}
    </div>
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-3">
          <span className="size-7 shrink-0 rounded-full bg-well" />
          <span className={`${bar} h-3.5 ${i % 2 ? "w-1/2" : "w-2/3"}`} />
        </div>
      ))}
    </div>
  </div>
);
