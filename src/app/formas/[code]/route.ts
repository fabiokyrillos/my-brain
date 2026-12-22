import { readFile } from "node:fs/promises";
import path from "node:path";
import { outlineOf } from "@/lib/outline";

/** `/formas/PT`, `/formas/BR-PE`: the outline that stands for a city without a picture, made once, at the build, from the two maps. */
export const dynamic = "force-static";
export const dynamicParams = false;

const mapOf = (code: string) => readFile(path.join(process.cwd(), "public", "maps", code.startsWith("BR-") ? "brazil.svg" : "world.svg"), "utf8");

export async function generateStaticParams() {
  const maps = await Promise.all([mapOf("PT"), mapOf("BR-PE")]);
  return maps.flatMap((map) => [...map.matchAll(/\sid="((?:BR-)?[A-Z]{2})"/g)].map(([, code]) => ({ code })));
}

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const outline = outlineOf(await mapOf(code), code);
  return outline ? new Response(outline, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } }) : new Response(null, { status: 404 });
}
