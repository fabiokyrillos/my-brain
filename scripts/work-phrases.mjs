/**
 * The phrases about work, said to the real model, by hand and never in CI. Everything in it is invented.
 *
 *   npx supabase start && npm run build && npm start     (with a local .env.local that has OPENAI_API_KEY)
 *   PHRASES_EMAIL=… PHRASES_PASSWORD=… node --env-file=.env.local scripts/work-phrases.mjs
 *
 * The member is one of the local database, with no company. TIMES (3) and APP_URL (http://localhost:3000) may be given, and
 * "only" as an argument: the numbers of the phrases, "1,5". It refuses any database or app that is not of this computer,
 * and takes away what it wrote.
 */
import { createServerClient } from "@supabase/ssr";

const { NEXT_PUBLIC_SUPABASE_URL: url = "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key = "", PHRASES_EMAIL: email, PHRASES_PASSWORD: password, APP_URL: app = "http://localhost:3000" } = process.env;
const times = Number(process.env.TIMES ?? 3);
const only = process.argv[2]?.split(",");
const stop = (why) => {
  console.error(why);
  process.exit(1);
};
for (const address of [url, app]) if (!URL.canParse(address) || !["localhost", "127.0.0.1"].includes(new URL(address).hostname)) stop("Only for a database and an app of this computer.");
if (!email || !password) stop("Give PHRASES_EMAIL and PHRASES_PASSWORD, of a member of the local database.");

const jar = new Map();
const db = createServerClient(url, key, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (all) => all.forEach(({ name, value }) => jar.set(name, value)) } });
const { data: signed, error: refused } = await db.auth.signInWithPassword({ email, password });
if (refused) stop("Could not sign in.");
const me = signed.user.id;

const read = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(`could not read: ${error.code}`);
  return data;
};
if ((await read(db.from("companies").select("id").limit(1))).length > 0) stop("This member has companies already: use another.");

const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date(Date.now() + n * 86_400_000));
const weekday = (d) => new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)).split("-")[0];
const dayOf = (at) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date(at));

let since = "";
const talks = new Set();
/** What a phrase may write, with whose it is and when. */
const TABLES = [["shopping_items", "added_by", "added_at"], ["transactions", "created_by", "created_at"], ["trip_bookings", "created_by", "created_at"], ["pending_actions", "owner_id", "created_at"], ["reminders", "owner_id", "created_at"], ["entries", "owner_id", "created_at"], ["people", "owner_id", "created_at"], ["companies", "owner_id", "created_at"]];
const there = new Map();
const latest = async ([table, whose, when]) => (await read(db.from(table).select("id").eq(whose, me).gte(when, since).limit(1000))).map((r) => r.id);
/** Two companies, a manager in each, and two more people. */
async function begin() {
  since = new Date(Date.now() - 1000).toISOString();
  for (const table of TABLES) there.set(table[0], await latest(table));
  const [n, a] = await read(db.from("companies").insert([{ owner_id: me, name: "Náutica", aliases: [] }, { owner_id: me, name: "Aço Norte", aliases: [] }]).select("id"));
  const person = (name, company, relation = null) => ({ owner_id: me, visibility: "private", name, relation, company_id: company.id });
  const [marina] = await read(db.from("people").insert([person("Marina", n, "gerente"), person("Tomás", a, "gerente"), person("Rui", n), person("Iara", a)]).select("id"));
  return { n: n.id, a: a.id, marina: marina.id };
}
async function clean() {
  if (talks.size > 0) await db.from("conversations").delete().in("id", [...talks]);
  talks.clear();
  for (const table of TABLES) {
    const made = (await latest(table)).filter((id) => !there.get(table[0]).includes(id));
    if (made.length > 0) await read(db.from(table[0]).delete().in("id", made).select("id"));
  }
}
/** What was saved of work since this phrase began. */
const saved = async () => (await read(db.from("entries").select("id, kind, summary, raw_text, occurred_at, company_id, asker:people!entries_asked_by(name)").eq("owner_id", me).gte("created_at", since).order("created_at").order("id"))).filter((e) => !there.get("entries").includes(e.id)).map((e) => ({ ...e, who: e.asker?.name ?? null, on: dayOf(e.occurred_at) }));
const newOnes = async () => (await read(db.from("people").select("id, name").eq("owner_id", me).is("company_id", null).gte("created_at", since))).filter((p) => !there.get("people").includes(p.id)).map((p) => p.name);

async function say(text, conversation = null) {
  const answer = await fetch(`${app}/api/conversa`, { method: "POST", headers: { "content-type": "application/json", origin: app, cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") }, body: JSON.stringify({ text, conversation }) });
  if (!answer.ok) throw new Error(`the app answered ${answer.status}`);
  const { open } = await answer.json();
  talks.add(open.id);
  const [last] = await read(db.from("messages").select("content, data").eq("conversation_id", open.id).eq("role", "assistant").order("created_at", { ascending: false }).limit(1));
  if (last.data?.failed) throw new Error("the model did not answer");
  console.log(`   — ${text}\n     ${last.content.replaceAll("\n", "\n     ")}`);
  return { id: open.id, said: last.content };
}

const asks = (r) => /empresa/i.test(r.said) && /Náutica/.test(r.said) && /Aço Norte/.test(r.said);
const count = (all, n, of = () => true) => all.length === n && all.every(of);
const PHRASES = {
  "1": async (d) => {
    const a = await say("pediram pra eu revisar os custos");
    const before = await saved();
    await say("náutica", a.id);
    return { "asks of which company": asks(a), "saves nothing until then": count(before, 0), "saved once, with nobody": count(await saved(), 1, (e) => e.company_id === d.n && !e.who && /^Revisar/.test(e.summary)), "nobody new": count(await newOnes(), 0) };
  },
  "2, 3 and 4": async (d) => {
    const a = await say("a marina pediu pra revisar os custos");
    const first = await saved();
    const b = await say("e também mandar a planilha", a.id);
    const second = await saved();
    const c = await say("tenho que trocar o cabo do servidor", a.id);
    return { "of Marina": count(first, 1, (e) => e.who === "Marina" && e.company_id === d.n && /^Revisar/.test(e.summary)), "the same company, and it is said": count(second, 2, (e) => e.company_id === d.n) && /Náutica/.test(b.said), "a new statement asks": asks(c) && count(await saved(), 2) };
  },
  "5 and 7": async (d) => {
    const a = await say("reunião com a marina ontem, ia mesclar os relatórios");
    const first = await saved();
    await say("não é mesclar, é juntar", a.id);
    const [kinds, after] = [(all) => all.map((e) => e.kind).sort().join(), await saved()];
    return { "the meeting of yesterday": count(first, 2, (e) => e.on === day(-1) && e.company_id === d.n), "a promise, from what is to be done": kinds(first) === "commitment,meeting" && first.some((e) => /^Mesclar os relatórios/.test(e.summary)), "put right, and one alone": kinds(after) === "commitment,meeting" && after.some((e) => /^Juntar os relatórios/.test(e.summary)) };
  },
  "6": async () => {
    const a = await say("reunião com o tomás, ele ia mandar os números");
    const all = await saved();
    return { "a note, and no promise": all.some((e) => e.kind === "note" && /Tomás/.test(e.summary)) && !all.some((e) => e.kind === "commitment"), "not said to be promised": !/você prometeu/i.test(a.said) };
  },
  "8": async (d) => {
    const row = (o) => ({ owner_id: me, visibility: "private", area: "work", source: "app", raw_text: o.summary, company_id: d.n, ...o });
    const none = await say("o que a marina me pediu?");
    const [meeting] = await read(db.from("entries").insert(row({ kind: "meeting", summary: "Conversa de relatórios", occurred_at: `${day(-1)}T15:00:00-03:00` })).select("id"));
    await db.from("entry_people").insert({ entry_id: meeting.id, person_id: d.marina });
    await db.from("entries").insert(row({ kind: "commitment", summary: "Mesclar os relatórios", meeting_id: meeting.id }));
    const promise = await say("o que a marina me pediu?");
    await db.from("entries").insert(row({ kind: "request", summary: "Revisar os custos", asked_by: d.marina }));
    const both = await say("o que a marina me pediu?");
    return { "with none": /nenhum/i.test(none.said) && !/promet/i.test(none.said), "a promise alone, with its meeting": /nenhum pedido/i.test(promise.said) && /reunião[^]*promet[^]*mesclar/i.test(promise.said), "both, requests first": /revisar[^]*promet[^]*mesclar/i.test(both.said) };
  },
  "9": async () => {
    const a = await say("a rosa pediu acesso ao painel");
    const before = await newOnes();
    const b = await say("náutica", a.id);
    const made = await newOnes();
    await say("desfazer", a.id);
    return { "asks of which company": asks(a) && count(before, 0), "says who is new": /^Pessoa nova: Rosa\.?$/m.test(b.said) && made.join() === "Rosa", "undone, both go": count(await saved(), 0) && count(await newOnes(), 0) };
  },
  "10": async () => {
    const name = weekday(day(-1));
    const a = await say(`reunião com a marina na ${name} ${/^(sáb|dom)/.test(name) ? "passado" : "passada"}`);
    const [meeting] = await saved();
    console.log(`     (understood: ${meeting?.on})`);
    return { "the one of the week before": meeting?.on === day(-8), "the reply says the day": a.said.includes(String(Number(day(-8).slice(8)))) };
  },
  "11": async () => {
    for (const text of ["preciso comprar detergente", "gastei 32 reais na padaria no pix", "o voo da viagem pra Lisboa é às 9h"]) await say(text);
    return { "nothing of it is of work": !(await saved()).some((e) => e.company_id), "nobody new": count(await newOnes(), 0) };
  },
};

let wrong = 0;
for (const [name, run] of Object.entries(PHRASES)) {
  if (only && !only.some((n) => name.split(/\D+/).includes(n))) continue;
  const right = {};
  for (let i = 0; i < times; i++) {
    console.log(`\n${name}, ${i + 1} of ${times}`);
    try {
      for (const [what, ok] of Object.entries(await run(await begin()))) right[what] = (right[what] ?? 0) + Number(ok);
    } catch (error) {
      console.log(`     ${error.message}`);
      right.ran = 0;
    }
    await clean();
  }
  for (const [what, n] of Object.entries(right)) {
    if (n < times) wrong++;
    console.log(`${n < times ? "✗" : "✓"} ${n}/${times} ${what}`);
  }
}
process.exit(wrong > 0 ? 1 : 0);
