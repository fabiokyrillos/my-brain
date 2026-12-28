import { readAbout } from "@/lib/conversation";
import { requireSession } from "@/lib/session";
import { readWhere } from "@/lib/talk-about";
import { answer, notOurs, readBody } from "../answer";

/** What the page that the person is on is, in words, and what may be asked from it. What the page is goes in the body, so that it is in no address and no log. */
export async function POST(request: Request) {
  const body = await readBody<{ where: unknown }>(request);
  if (!body) return notOurs();
  return answer({ about: await readAbout(await requireSession(), readWhere(body.where)) });
}
