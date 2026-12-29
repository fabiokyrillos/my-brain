import type { Cover } from "@/lib/covers";
import { groundOf } from "@/lib/trip-days";
import type { City } from "@/lib/trips";
import { button } from "@/components/button";
import { CoverPhoto } from "@/components/cover-photo";
import { Picture } from "@/components/picture";
import { type StandIn, cityStand } from "@/components/stand";

/** What stands for the photo of a trip: the outline of where it begins on the colour that is always that of the city; with no stop yet, the icon on one of its own. */
export const tripStand = (trip: string, city?: Pick<City, "id" | "country_code" | "state_code">): StandIn => ({ ...(city ? cityStand(city) : { icon: "flight" as const }), ground: groundOf(city?.id ?? trip) });

/** The picture at the top of a city, or its stand-in at the same size; under it, whose it is. A press opens it large. */
export function CoverHero({ src, of, stand, credit }: { src: string | null; of: string; stand: StandIn; credit?: Cover["credit"] }) {
  return (
    <figure className="flex min-w-0 flex-col">
      <div className="relative rounded-panel">
        <Picture src={src} stand={stand} eager className="aspect-video w-full rounded-panel" />
        {src ? <CoverPhoto src={src} of={of} credit={credit} /> : null}
      </div>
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
