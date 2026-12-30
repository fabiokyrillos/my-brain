import type { Suggestion } from "@/lib/launch";
import { requireSession } from "@/lib/session";
import { MONEY_KIND_KEYS, oneOf } from "@/lib/vocab";
import { answer, notOurs, readBody } from "../conversa/answer";

/**
 * The names already launched that have what is being typed in "Novo lançamento", with what the household usually says of
 * each: its own rows, read as the member. What is typed goes in the body, so that it is in no address and no log. A route,
 * and not an action: actions run one at a time in the browser, and a launch would wait for this.
 */
export async function POST(request: Request) {
  const body = await readBody<{ kind: unknown; text: unknown }>(request);
  if (!body) return notOurs();
  const kind = oneOf(MONEY_KIND_KEYS, String(body.kind ?? ""));
  if (!kind || typeof body.text !== "string") return answer({ names: [] });
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc("launch_suggestions", { p_kind: kind, p_text: body.text.slice(0, 300) });
  if (error) {
    console.error("launch_suggestions failed", error.code);
    return answer({ names: [] }, 503);
  }
  return answer({ names: (data ?? []) as Suggestion[] });
}
