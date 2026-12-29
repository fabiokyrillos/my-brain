import { groundOf } from "@/lib/trip-days";
import type { City } from "@/lib/trips";
import { type StandIn, cityStand } from "@/components/stand";

/** What stands for the photo of a trip: the outline of where it begins on the colour that is always that of the city; with no stop yet, the icon on one of its own. */
export const tripStand = (trip: string, city?: Pick<City, "id" | "country_code" | "state_code">): StandIn => ({ ...(city ? cityStand(city) : { icon: "flight" as const }), ground: groundOf(city?.id ?? trip) });
/** The same for a city: its outline, on its colour. */
export const cityOnGround = (c: { city_id: string; country_code: string; state_code: string | null }): StandIn => ({ ...cityStand(c), ground: groundOf(c.city_id) });
