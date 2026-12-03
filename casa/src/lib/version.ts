/**
 * App version metadata.
 *
 * `__APP_VERSION__` and `__APP_BUILD_DATE__` are injected at build time by Vite
 * (see `define` in vite.config.ts). They give the user a way to confirm which
 * version is currently running — useful for verifying that a fresh deploy
 * actually replaced the cached PWA version.
 */
declare const __APP_VERSION__: string;
declare const __APP_BUILD_DATE__: string;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";

export const APP_BUILD_DATE: string =
  typeof __APP_BUILD_DATE__ !== "undefined" ? __APP_BUILD_DATE__ : new Date().toISOString();

/** Human-friendly build date in pt-BR (e.g. "25/04/2026 14:32"). */
export function formatBuildDate(iso: string = APP_BUILD_DATE): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
