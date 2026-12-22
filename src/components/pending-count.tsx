import "server-only";
import { readPending } from "@/lib/pending";
import { readSession } from "@/lib/session";
import { TakePending } from "./shell";

/** Counts what waits behind the bell, with this rendering's own reads. When they fail the bell keeps the number it had. */
export async function PendingCount() {
  const session = await readSession();
  if (!session) return <TakePending count={null} at={0} />;
  const read = await readPending(session).catch(() => null);
  return read ? <TakePending count={read.count} at={read.at} /> : null;
}
