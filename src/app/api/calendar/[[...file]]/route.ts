import { type FeedRow, calendarFile, secretIn } from "@/lib/calendar";
import { calendarFeed } from "@/lib/supabase/calendar";

const NEVER_KEPT = { "cache-control": "no-store" };

/**
 * `/api/calendar/<secret>.ics`: the calendar that a member's phone subscribes to, let through with no session. The secret
 * is a password: nothing of the address is ever logged. One of the right form gets a file, with no event when it is not
 * (or is no longer) a secret, so the answer never says whether a link exists; any other address under here gets a 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ file?: string[] }> }) {
  const secret = secretIn((await params).file);
  if (!secret) return new Response(null, { status: 404, headers: NEVER_KEPT });

  let rows: FeedRow[];
  try {
    rows = await calendarFeed(secret);
  } catch (error) {
    // Not an empty file, which would take everything out of the phone: it keeps what it has and asks again later.
    console.error("calendar read failed", error instanceof Error ? error.message : "");
    return new Response(null, { status: 503, headers: NEVER_KEPT });
  }
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return new Response(calendarFile(rows, host, new Date()), { headers: { ...NEVER_KEPT, "content-type": "text/calendar; charset=utf-8" } });
}
