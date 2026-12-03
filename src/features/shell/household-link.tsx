import type { MouseEvent } from "react";
import { Sofa } from "lucide-react";
import type { Locale } from "@/lib/preferences";

/**
 * The way to Casa Amor Fluxo, the household application served under this
 * origin at `/casa` (ADR-197).
 *
 * A plain anchor and not `next/link`, on purpose: `/casa` is another
 * deployment behind a rewrite, so following it must be a full navigation.
 * A client-side transition would ask this application's router for a route it
 * does not have.
 *
 * It is not a `NavigationKey` either. Those are this application's own
 * destinations, with a locale, an active state and a place in the mobile bar's
 * census; this is a door out of it, and it carries none of the three.
 */
export const HOUSEHOLD_HREF = "/casa/";

export const householdLinkCopy = {
  "pt-BR": { label: "Casa", hint: "Finanças, viagens e a casa" },
  en: { label: "Household", hint: "Finances, trips and the house" },
} as const satisfies Record<Locale, { label: string; hint: string }>;

export function HouseholdLink({
  locale,
  className,
  iconSize,
  iconStroke,
  onClick,
}: {
  locale: Locale;
  className: string;
  iconSize: number;
  iconStroke: number;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const copy = householdLinkCopy[locale];
  return (
    <a className={className} href={HOUSEHOLD_HREF} onClick={onClick} title={copy.hint}>
      <Sofa aria-hidden="true" size={iconSize} strokeWidth={iconStroke} />
      <span>{copy.label}</span>
    </a>
  );
}
