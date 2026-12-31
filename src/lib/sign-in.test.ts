// What the sign-in service answers, what that means, and what the log keeps of it. No network: every answer is invented. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { backTo, refusalOf } from "./sign-in.ts";
import { authAnswers, whoIs } from "./supabase/auth-answers.ts";

/** The library goes on waiting between its tries, up to half a minute: the test does not wait for that. */
const wait = setTimeout;
globalThis.setTimeout = ((run: () => void, ms?: number) => {
  const timer = wait(run, ms);
  return (ms ?? 0) > 1000 ? timer.unref() : timer;
}) as typeof setTimeout;

const json = (status: number, body: object) => () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const html = (status: number) => () => new Response("<html><head><title>Just a\n moment...</title></head><body>secret</body></html>", { status, headers: { server: "cloudflare", "cf-ray": "abc-GRU", "cf-mitigated": "challenge", "set-cookie": "a=b" } });
const wrong = json(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
const many = json(429, { code: 429, error_code: "over_request_rate_limit", msg: "Request rate limit reached" });
const none = () => {
  throw new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } });
};

/** The real library, with a session kept in memory, over answers of ours. `age`: seconds until its token expires. */
function client(answer: () => Response, age?: number) {
  const lines: string[] = [], store = new Map<string, string>();
  let asked = 0;
  const answers = authAnswers(async () => (asked++, answer()), (line) => lines.push(line));
  const key = "sb-x-auth-token";
  if (age !== undefined) store.set(key, JSON.stringify({ access_token: "a.b.c", refresh_token: "r", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + age, token_type: "bearer", user: { id: "u" } }));
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const { auth } = createClient("https://x.supabase.co", "k", { global: { fetch: answers.fetch }, auth: { storage, storageKey: key, autoRefreshToken: false, skipAutoInitialize: true } });
  return { auth, answers, lines, kept: () => store.has(key), asked: () => asked };
}
const outcome = async (answer: () => Response) => {
  const c = client(answer);
  const { error } = await c.auth.signInWithPassword({ email: "helena@demo.invalid", password: "segredo" });
  return [refusalOf(error!), c.lines] as const;
};

test("only the service itself says that a password is wrong, or that there were too many attempts", async () => {
  assert.deepEqual(await outcome(wrong), ["wrong", []]);
  assert.deepEqual(await outcome(many), ["many", []]);
  for (const answer of [html(403), html(429), html(503), () => new Response("", { status: 403 }), () => new Response(null, { status: 502 }), json(500, { msg: "x" }), json(400, { error_code: "other", msg: "x" }), none]) assert.equal((await outcome(answer))[0], "silent", String(answer));
});

test("the log has one line, with the answer and nothing of the person", async () => {
  const [, lines] = await outcome(html(403));
  assert.deepEqual(lines, ['sign-in did not answer /auth/v1/token status=403 server=cloudflare cf-ray=abc-GRU cf-mitigated=challenge title="Just a moment..."']);
  assert.deepEqual((await outcome(none))[1], ["sign-in did not answer /auth/v1/token status=0 why=ECONNREFUSED"]);
  const long = await outcome(() => new Response(`<title>${"x".repeat(300)}</title>`, { status: 403 }));
  assert.match(long[1][0], /title="x{80}"$/);
});

test("a session that cannot be renewed is kept, and the page does not wait for the library to give up", async () => {
  for (const answer of [html(403), html(429), many, none, () => new Response("", { status: 403 })]) {
    const c = client(answer, -10), from = Date.now();
    const work = whoIs({ getClaims: () => c.auth.getClaims() }, { ...c.answers, within: (w) => c.answers.within(w, 300) });
    assert.equal(await work, "silent");
    assert.ok(Date.now() - from < 1000);
    assert.ok(c.kept());
    assert.equal(c.lines.length, 1);
    const asked = c.asked();
    await new Promise((done) => setTimeout(done, 900));
    assert.equal(c.asked(), asked, "nothing is sent once the page has stopped waiting");
    assert.ok(c.kept());
  }
});

test("a session that the service refuses is gone, and with none nothing is asked", async () => {
  const gone = client(json(400, { error_code: "refresh_token_not_found", msg: "x" }), -10);
  assert.equal(await whoIs(gone.auth, gone.answers), null);
  assert.ok(!gone.kept());
  const nobody = client(none);
  assert.equal(await whoIs(nobody.auth, nobody.answers), null);
  assert.equal(nobody.asked(), 0);
});

test("only what is asked of the sign-in is looked at", async () => {
  const lines: string[] = [], { fetch } = authAnswers(async () => html(403)(), (line) => lines.push(line));
  assert.equal((await fetch("https://x.supabase.co/rest/v1/members")).status, 403);
  assert.deepEqual(lines, []);
});

test("the way back leads only to a page of this app", () => {
  assert.equal(backTo("/financas/lancamentos?busca=a?b&mes=2026-12"), "/financas/lancamentos?busca=a?b&mes=2026-12");
  for (const no of [null, "", "nos", "//x.com", "/\\x.com", "https://x.com/", "/login", "/login?volta=/", "/a/..//x.com"]) assert.equal(backTo(no), "/", String(no));
});
