import Link from "next/link";
import { LinkPending } from "./link-pending";

/** The one thing that stands out in a page and is known by its photo: a link as a whole, with its `state`, its name and a line on a ground of night at the foot of the `picture`. `children`: what else it says, under them. */
export function PhotoCard({ href, picture, state, title, line, children }: { href: string; picture: React.ReactNode; state: React.ReactNode; title: string; line: string; children?: React.ReactNode }) {
  return (
    <section className="answers relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-panel text-on-night has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink narrow:order-1">
      <span className="absolute inset-0 -z-1">{picture}</span>
      <div className="flex flex-col gap-1 over-photo px-4 pt-10 pb-4 [--ramp:4rem]">
        <div className="flex">{state}</div>
        <h2 className="fit-title-1/9 leading-tight font-extrabold wrap-anywhere">
          <Link href={href} className="stretch outline-none">
            {title}
            <LinkPending />
          </Link>
        </h2>
        <p className="text-label first-letter:uppercase">{line}</p>
        {children}
      </div>
    </section>
  );
}
