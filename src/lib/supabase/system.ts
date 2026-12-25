import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Session } from "@/lib/session";
import { DEFAULT_TIMEZONE } from "@/lib/time";
import { phoneKey } from "@/lib/whatsapp";
import { supabaseEnv } from "./env";

/**
 * The only file that uses SUPABASE_SECRET_KEY, imported only by the two routes under /api/whatsapp/.
 * It serves three things: finding the member by phone, opening a session for that member,
 * and the reminders endpoint (claiming the due reminders, the house's morning notices and the weeks to tell, and keeping
 * what is told in the conversation). Everything else runs as the member, under RLS: the week itself is read so.
 */

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export function systemClient(): SupabaseClient {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(supabaseEnv().url, key, NO_SESSION);
}

export type Member = { id: string; display_name: string; phone: string; timezone: string };

/** The members who can use the door. */
export async function doorMembers(): Promise<Member[]> {
  const { data, error } = await systemClient()
    .from("members")
    .select("id, display_name, phone, timezone")
    .not("phone", "is", null);
  if (error) throw new Error("could not read members");
  return (data ?? []) as Member[];
}

/** The member whose `members.phone` matches this number (area code plus last eight digits), or null. */
export async function findMemberByPhone(phone: string): Promise<Member | null> {
  const key = phoneKey(phone);
  return (await doorMembers()).find((m) => phoneKey(m.phone) === key) ?? null;
}

type Opened = Session & { close: () => Promise<void> };
/** The sessions open now, by member, and how many messages are using each. */
const inUse = new Map<string, { opened: Promise<Opened>; users: number }>();

/**
 * Opens a session as the member. Messages handled at the same time (an album of photos) share one: a new sign-in link
 * cancels the one before it, so several at once would refuse each other. `close` signs it out after the last of them.
 */
export async function openMemberSession(member: Member): Promise<Opened> {
  const shared = inUse.get(member.id) ?? { opened: signInRetrying(member), users: 0 };
  inUse.set(member.id, shared);
  shared.users++;
  const leave = () => {
    if (--shared.users > 0) return false;
    if (inUse.get(member.id) === shared) inUse.delete(member.id);
    return true;
  };
  try {
    const opened = await shared.opened;
    return { ...opened, close: async () => { if (leave()) await opened.close(); } };
  } catch (error) {
    leave();
    throw error;
  }
}

/** Another instance of the server may be signing the same member in: its link cancels this one, so it is tried again. */
async function signInRetrying(member: Member, tries = 6): Promise<Opened> {
  for (let i = 1; ; i++) {
    try {
      return await signIn(member);
    } catch (error) {
      if (i === tries) throw error;
      await new Promise((done) => setTimeout(done, Math.random() * 250 * i));
    }
  }
}

/**
 * Signs in without sending any e-mail: a magic link is generated with the admin API, and its hashed token is verified
 * on a fresh publishable-key client. `close` signs that one session out.
 */
async function signIn(member: Member): Promise<Opened> {
  const admin = systemClient().auth.admin;
  const { data: user, error: userError } = await admin.getUserById(member.id);
  const email = user?.user?.email;
  if (userError || !email) throw new Error("member has no e-mail");

  const { data: link, error: linkError } = await admin.generateLink({ type: "magiclink", email });
  if (linkError || !link.properties?.hashed_token) throw new Error("could not generate a sign-in link");

  const { url, key } = supabaseEnv();
  const auth = createClient(url, key, NO_SESSION);
  const { data: verified, error: verifyError } = await auth.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: "email", // the documented type for a magic-link token hash ("magiclink" is its deprecated alias)
  });
  const accessToken = verified.session?.access_token;
  if (verifyError || !accessToken) throw new Error("could not open the member's session");

  const supabase = createClient(url, key, {
    ...NO_SESSION,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  return {
    supabase,
    userId: member.id,
    timezone: member.timezone || DEFAULT_TIMEZONE,
    displayName: member.display_name,
    // "local" ends this session only; the member's sessions in the app stay signed in.
    close: async () => {
      const { error } = await auth.auth.signOut({ scope: "local" });
      if (error) console.error("whatsapp session sign-out failed", error.message);
    },
  };
}
