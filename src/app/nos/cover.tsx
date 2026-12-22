import type { Cover } from "@/lib/covers";
import { button } from "@/components/button";
import { Picture } from "@/components/picture";
import type { StandIn } from "@/components/stand";

/** What stands for a trip that has no stop yet, and so no city. */
export const TRIP_STAND: StandIn = { icon: "flight" };

/** The picture at the top of a city or of a trip, or its stand-in at the same size; under it, whose it is. */
export function CoverHero({ src, stand, credit }: { src: string | null; stand: StandIn; credit?: Cover["credit"] }) {
  return (
    <figure className="flex min-w-0 flex-col">
      <Picture src={src} stand={stand} eager className="aspect-video w-full rounded-block" />
      {credit ? (
        <figcaption>
          <a href={credit.href} target="_blank" rel="noopener noreferrer" className={`${button.text} text-meta text-muted wrap-anywhere`}>
            {credit.text}
          </a>
        </figcaption>
      ) : null}
    </figure>
  );
}
