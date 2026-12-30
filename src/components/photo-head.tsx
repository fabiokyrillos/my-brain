import { HeadPicture } from "./moves-frame";
import type { StandIn } from "./stand";
import { TopBar } from "./top-bar";

/**
 * The head of a page that is known by its photo: on a phone from edge to edge under the top bar, never taller than 40% of
 * the window but when large text asks for it; on a computer a band over the columns, whose bar has the name too. At its
 * foot, over a ground of night (`over-photo`), what stands over the name (`state`), the name, and the `lines` under it.
 * `photo`: null when there is none, and then `stand` has its place; null too while the page is on its way. Its `opens` and
 * `credit` are given by the page: every page of the app has this head at hand, and none but a trip needs the viewer.
 * `under`: a line right under it all. Nothing cuts it, and it is over what follows: its picture grows from where it was pressed (`moves.ts`).
 */
export function PhotoHead({ title, back, edit, photo, stand, state, lines, under }: { title: React.ReactNode; back: React.ReactNode; edit?: React.ReactNode; photo: { src: string; opens: React.ReactNode; credit: React.ReactNode } | null; stand: StandIn | null; state?: React.ReactNode; lines: React.ReactNode[]; under?: React.ReactNode }) {
  return (
    <>
      <TopBar name={title} back={back} over titled />
      <header className="z-1 flex flex-col gap-1 phone:-mx-(--gutter) phone:-mt-[calc(var(--safe-top)+0.5rem)]">
        <div className="relative isolate flex min-h-[min(40svh,20rem)] flex-col justify-end bg-well desk:min-h-55 desk:rounded-panel">
          <HeadPicture src={photo?.src ?? null} stand={stand} />
          {photo?.opens}
          <div data-over-photo className={`pointer-events-none relative over-photo px-(--gutter) pt-10 pb-4 text-on-night desk:rounded-b-panel ${state ? "[--ramp:4rem]" : ""}`}>
            <div className="flex flex-col gap-1">
              {state ? <div className="flex">{state}</div> : null}
              <h1 className="line-clamp-2 fit-title-1/9 leading-tight wrap-anywhere [@media(max-height:30rem)]:line-clamp-1">{title}</h1>
              {lines.filter(Boolean).map((line, i) => (
                <p key={i} className="text-label first-letter:uppercase">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>
        {photo?.credit || under ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 px-(--gutter) desk:px-0">
            {under}
            {photo?.credit}
          </div>
        ) : null}
      </header>
      {edit}
    </>
  );
}
