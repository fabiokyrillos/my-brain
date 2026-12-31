import { AREAS, type AreaHref, areaOf } from "./areas.ts";

// What every page has of the scenes at hand; which one is of an address is in scene-of.ts, which comes with the drawings.

/** The scenes, the icons that answer the press and the opening of the app (docs/REDESIGN.md, section 34). False turns all of it off, whatever `MOVES` says. */
export const SCENES = true;

export type MainArea = Extract<AreaHref, "/" | "/financas" | "/lar" | "/nos">;
const FOUR: readonly string[] = AREAS.slice(0, 4).map((area) => area.href);

/** The one of the four areas that a path is in; null for Registros, Lembretes, Conta and "Entrar". */
export function mainOf(path: string): MainArea | null {
  const href = areaOf(path)?.href;
  return href && FOUR.includes(href) ? (href as MainArea) : null;
}
