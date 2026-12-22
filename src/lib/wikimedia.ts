import { fold } from "./text.ts";

/**
 * "Buscar na Wikipédia", apart from the network so that it is tested alone (wikimedia.test.ts): the questions, what their
 * answers say, and which files may be used. An answer is text from the web: everything in it is checked here, and only a
 * photo with an author, under a licence that allows reuse, comes out.
 */

export const WIKIS = ["pt.wikipedia.org", "en.wikipedia.org"] as const;
export const COMMONS = "commons.wikimedia.org";
export type Host = (typeof WIKIS)[number] | typeof COMMONS;

/** Where Wikimedia keeps the files themselves: the browser takes a picture from these two and nowhere else. */
const FILES = ["upload.wikimedia.org", "thumb.wikimedia.org"];

/** `url`: the file, large enough for a cover; `preview`: a smaller one, to choose by. Both where Wikimedia's answer says, at one of `FILES`. */
export type Candidate = { page: string; url: string; preview: string; credit: string; source: string };
export type Page = { title: string; file: string | null; english: string | null };

// The questions.

const common = { action: "query", format: "json", formatversion: "2" };
const picture = { prop: "pageimages|langlinks", piprop: "name", pilicense: "free", lllang: "en", lllimit: "10" };

/** The pages about a city, by its name and its state or country. */
export const searchFor = (name: string, where: string) => ({ ...common, ...picture, generator: "search", gsrsearch: `${name} ${where}`, gsrnamespace: "0", gsrlimit: "5" });
/** One page by its title. */
export const pageTitled = (title: string) => ({ ...common, ...picture, titles: title, redirects: "1" });
/** Whose a file is, under which licence, and where it is, also at 960 px and at twice that. */
export const fileNamed = (file: string) => ({ ...common, titles: `File:${file}`, prop: "imageinfo", iiprop: "url|mime|size|extmetadata", iiurlwidth: "960", iiextmetadatafilter: "Artist|LicenseShortName" });

// The answers.

type Json = Record<string, unknown>;
const object = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.map(object) : []);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** The page of the city: the one with its very name, or else the first found ("Nova York" is told of in "Nova Iorque"). */
export function pageOf(answer: unknown, name: string): Page | null {
  const pages = list(object(object(answer).query).pages)
    .filter((p) => text(p.title) && p.missing !== true)
    .sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0));
  const p = pages.find((x) => fold(String(x.title)) === fold(name)) ?? pages[0];
  return p ? { title: String(p.title), file: text(p.pageimage), english: text(list(p.langlinks)[0]?.title) } : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** The words of a piece of HTML, on one line; what it hides is left out. */
export const plainText = (html: string) =>
  html
    .replace(/<(\w+)[^>]*display:\s*none[^>]*>.*?<\/\1>/gis, "")
    .replace(/<(script|style)\b.*?<\/\1>/gis, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, dec, hex, word) => {
      const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
      return code === null ? (ENTITIES[String(word).toLowerCase()] ?? whole) : code > 31 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    })
    .replace(/\s+/g, " ")
    .replace(/ ([,.;:)])/g, "$1")
    .trim();

/** The licences under which a file may be used here, by the short name Commons gives them; no other is. */
export function licenceOf(value: unknown): string | null {
  const name = (text(value) ?? "").replace(/\s+/g, " ");
  if (/^public domain$/i.test(name)) return "domínio público";
  return /^(CC0( 1\.0)?|CC BY(-SA)? \d[\d.,-]*( [a-z]{2,4})?)$/i.test(name) ? name : null;
}

const NOBODY = /^(unknown|anonymous|not provided|n\/a|desconhecid|an[oô]nim|autor desconhecid)/i;
const MAX_AUTHOR = 120;

function authorOf(value: unknown): string | null {
  const name = plainText(text(value) ?? "");
  if (!name || NOBODY.test(name)) return null;
  return name.length > MAX_AUTHOR ? `${name.slice(0, MAX_AUTHOR - 1).trimEnd()}…` : name;
}

const address = (value: unknown, hosts: string[], path: RegExp) => {
  const url = text(value) && URL.canParse(String(value)) ? new URL(String(value)) : null;
  return url?.protocol === "https:" && hosts.includes(url.host) && !url.username && !url.password && path.test(url.pathname) ? url : null;
};

/** A photo of Commons where the browser may take it, without what the address says besides. */
export const photoAt = (value: unknown) => {
  const url = address(value, FILES, /^\/wikipedia\/commons\/[^?#]+\.jpe?g$/i);
  return url ? `${url.origin}${url.pathname}` : null;
};

/** The page of a file at Commons, the only address a credit leads to. */
export const sourceOf = (value: unknown) => {
  const url = address(value, [COMMONS], /^\/wiki\/File:./);
  return url ? `${url.origin}${url.pathname}` : null;
};

/** What Commons says of a file, when it may be a cover: a photo (JPEG, which leaves out flags, arms and maps), with its author and its licence. */
export function candidateOf(answer: unknown, page: string): Candidate | null {
  const info = list(list(object(object(answer).query).pages)[0]?.imageinfo)[0] ?? {};
  const about = object(info.extmetadata);
  const file = photoAt(info.url);
  const [author, licence, source] = [authorOf(object(about.Artist).value), licenceOf(object(about.LicenseShortName).value), sourceOf(info.descriptionurl)];
  if (!file || !author || !licence || !source || info.mime !== "image/jpeg") return null;
  // No wider than 1920 px, which is what the browser makes a cover of.
  const preview = photoAt(info.thumburl) ?? (Number(info.width) <= 1920 ? file : null);
  const url = Number(info.width) <= 1920 ? file : (photoAt(object(info.responsiveUrls)["2"]) ?? preview);
  return url && preview ? { page, url, preview, credit: `${author}, ${licence}`, source } : null;
}
