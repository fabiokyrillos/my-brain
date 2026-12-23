/** The versions of the app (VERSIONING.md), and CHANGELOG.md read by hand. No imports: the browser compares versions with it too. Tested in releases.test.ts. */

export const SIZES = ["grande", "média", "pequena"] as const;
export type Size = (typeof SIZES)[number];
/** `name`: a small one may have none. */
export type Release = { version: string; size: Size; date: string; name: string | null; lines: string[] };

const HEAD = /^## (\d+\.\d+\.\d+) · (grande|média|pequena) · (\d{4}-\d{2}-\d{2})$/;

/** The entries of the file, in its order. What stands before the first one is not of any. */
export function releasesIn(changelog: string): Release[] {
  const found: Release[] = [];
  for (const line of changelog.split(/\r?\n/)) {
    const [, version, size, date] = HEAD.exec(line) ?? [];
    const last = found.at(-1);
    if (version) found.push({ version, size: size as Size, date, name: null, lines: [] });
    else if (last && line.startsWith("- ")) last.lines.push(line.slice(2));
    else if (last && line && !last.name && last.lines.length === 0) last.name = line;
  }
  return found;
}

const numbers = (version: string) => version.split(".").map(Number);

/** Which of the three numbers is the first that differs: 0, 1 or 2; -1 when none does. */
const moved = (from: string, to: string) => numbers(to).findIndex((n, i) => n !== numbers(from)[i]);

/** Whether `version` is higher than `than`. */
export function isHigher(version: string, than: string) {
  const at = moved(than, version);
  return at >= 0 && numbers(version)[at] > numbers(than)[at];
}

/** The size that the step from one version to a higher one calls for; null when the numbers after the one that moved are not back at 0. */
export function sizeOfStep(from: string, to: string): Size | null {
  const at = moved(from, to);
  return isHigher(to, from) && numbers(to).slice(at + 1).every((n) => n === 0) ? SIZES[at] : null;
}
