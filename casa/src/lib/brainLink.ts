/**
 * Where My Brain lives, seen from Casa.
 *
 * Casa is served on two kinds of origin. Under My Brain's domain it sits at
 * `/casa/` and the root of the same origin is My Brain, so a way back makes
 * sense. On Casa's own domains the root redirects to Casa itself, and the
 * people who arrive there may have no My Brain account, so no link is offered.
 */
const BRAIN_HOSTS: readonly string[] = ["mybrain.maracatutech.com.br"];

/** Pure: the address of My Brain for this host, or null when there is none. */
export function brainHrefFor(hostname: string): string | null {
  return BRAIN_HOSTS.includes(hostname.toLowerCase()) ? "/" : null;
}

export function brainHref(): string | null {
  return typeof window === "undefined" ? null : brainHrefFor(window.location.hostname);
}
