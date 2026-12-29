import type { Metadata } from "next";
import { Page, PageHead } from "@/components/page";
import { HouseTabs } from "../views";
import { type Session, isMember, requireSession } from "@/lib/session";
import { newExpiry, readExpiries } from "@/lib/expiries";
import { dayText, houseToday, readDates, rows } from "@/lib/house";
import { type Bought, LOOKED_AT, buyAgain, yearBefore } from "@/lib/shopping";
import { DEFAULT_TIMEZONE, localParts, startOfDay } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { ChoresView } from "./chores";
import { DatesFilter, DatesView } from "./dates";
import { type Listed, Shopping } from "./shopping";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = ["tarefas", "compras", "datas"] as const;

export default async function HousePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const view = oneOf(VIEWS, sp.ver) ?? "tarefas";

  const { supabase: db } = session;
  const expires = view === "datas" && (await isMember());

  return (
    <Page>
      <PageHead title="Casa" root more={expires ? [{ label: "Novo vencimento", href: newExpiry() }] : undefined} period={expires ? <DatesFilter label="O que mostrar na lista" /> : undefined} />
      <HouseTabs />

      {view === "tarefas" ? <ChoresView session={session} all={sp.inativas === "1"} year={sp.periodo === "12-meses"} /> : null}
      {view === "compras" ? <ShoppingView db={db} /> : null}
      {view === "datas" ? <Dates db={db} /> : null}
    </Page>
  );
}

async function Dates({ db }: { db: Session["supabase"] }) {
  const [member, dates, [expiries]] = await Promise.all([isMember(), readDates(db), Promise.allSettled([readExpiries(db)])]);
  // What expires is told to a member only, and the page has nothing of it for anyone else.
  return <DatesView dates={dates} expiries={!member ? [] : expiries.status === "fulfilled" ? expiries.value : null} member={member} today={houseToday()} />;
}

const ITEM = "id, name, quantity, added_at, bought_at";
type Row = Listed & { bought_at: string | null };
const bought = (i: Row): i is Row & { bought_at: string } => i.bought_at !== null;

async function ShoppingView({ db }: { db: Session["supabase"] }) {
  const today = houseToday();
  // The day of the house, as its chores have: it begins at the same moment for both.
  const midnight = startOfDay(today, DEFAULT_TIMEZONE).toISOString();
  const items = () => db.from("shopping_items").select(ITEM);
  const [now, before, [often]] = await Promise.all([
    rows<Row>(items().or(`bought_at.is.null,bought_at.gte.${midnight}`).order("added_at", { ascending: false }).limit(500), "shopping list"),
    rows<Row>(items().lt("bought_at", midnight).order("bought_at", { ascending: false }).limit(20), "bought items"),
    Promise.allSettled([
      rows<Pick<Bought, "name" | "bought_at">>(
        db.from("shopping_items").select("name, bought_at").gte("bought_at", startOfDay(yearBefore(today), DEFAULT_TIMEZONE).toISOString()).order("bought_at", { ascending: false }).limit(LOOKED_AT),
        "what is bought often",
      ),
    ]),
  ]);
  const boughtToday = now.filter(bought).sort((a, b) => Date.parse(b.bought_at) - Date.parse(a.bought_at));
  return (
    <Shopping
      open={now.filter((i) => !bought(i))}
      today={boughtToday}
      before={before}
      days={Object.fromEntries(before.filter(bought).map((i) => [i.id, dayText(localParts(i.bought_at, DEFAULT_TIMEZONE).date)]))}
      again={often.status === "fulfilled" ? buyAgain(often.value, now.map((i) => i.name)) : null}
    />
  );
}
