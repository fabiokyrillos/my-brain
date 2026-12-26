import type { Metadata } from "next";
import { AddMany, AddRow } from "@/components/add-row";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { Columns } from "@/components/columns";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/fold";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { Opener } from "@/components/sheet";
import { Part, early } from "@/components/part";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { HouseTabs } from "../views";
import { type Session, isMember, requireSession } from "@/lib/session";
import { newExpiry, readExpiries } from "@/lib/expiries";
import { localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { dayText, readDates, readList, rows } from "@/lib/house";
import { addToList, deleteItem, returnToList, updateItem } from "./actions";
import { ChoresView } from "./chores";
import { DatesView } from "./dates";
import { Expiries } from "./expiries";
import { Starters } from "./starters";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = ["tarefas", "compras", "datas"] as const;

export default async function HousePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const view = oneOf(VIEWS, sp.ver) ?? "tarefas";

  const { supabase: db } = session;

  return (
    <Page>
      <PageHead title="Casa" root more={view === "datas" && (await isMember()) ? [{ label: "Novo vencimento", href: newExpiry() }] : undefined} />
      <HouseTabs />

      {view === "tarefas" ? <ChoresView session={session} all={sp.inativas === "1"} year={sp.periodo === "12-meses"} /> : null}
      {view === "compras" ? <ShoppingView db={db} timezone={session.timezone} /> : null}
      {view === "datas" ? <Dates db={db} /> : null}
    </Page>
  );
}

async function Dates({ db }: { db: Session["supabase"] }) {
  const expiries = early(readExpiries(db));
  const [member, dates] = await Promise.all([isMember(), readDates(db), Promise.allSettled([expiries])]);
  return (
    <DatesView
      dates={dates}
      expiries={
        member ? (
          <Part what="Não consegui ler os vencimentos agora." safe="Seus registros estão guardados." read={expiries}>
            {(all) => <Expiries expiries={all} />}
          </Part>
        ) : null
      }
    />
  );
}

function ItemFields({ i }: { i: { id: string; name: string; quantity: string | null } }) {
  return (
    <>
      <input type="hidden" name="id" value={i.id} />
      <Field label="Item">
        <input name="name" defaultValue={i.name} required maxLength={120} className={inputClass} />
      </Field>
      <Field label="Quantidade">
        <input name="quantity" defaultValue={i.quantity ?? ""} maxLength={60} className={inputClass} />
      </Field>
    </>
  );
}

/** What is written of an item that goes on the list. */
const NEW_ITEM = (
  <>
    <input name="name" required maxLength={120} placeholder="Item" aria-label="Item" className={`${inputClass} flex-1 basis-32`} />
    <input name="quantity" maxLength={60} placeholder="Quantidade" aria-label="Quantidade" className={`${inputClass} max-w-full flex-none basis-30`} />
  </>
);

async function ShoppingView({ db, timezone }: { db: Session["supabase"]; timezone: string }) {
  const [open, bought] = await Promise.all([
    readList(db),
    rows<{ id: string; name: string; quantity: string | null; bought_at: string }>(
      db.from("shopping_items").select("id, name, quantity, bought_at").not("bought_at", "is", null).order("bought_at", { ascending: false }).limit(20),
      "bought items",
    ),
  ]);
  return (
    <Columns
      left={
        <Block title="Lista">
          {open.length === 0 ? (
            <Empty title="Nada faltando." action={<Starters words={["Leite", "Pão", "Papel-toalha"]} />}>
              O que acabar em casa entra aqui e sai quando alguém comprar.
            </Empty>
          ) : null}
          <Rows>
            {open.map((i) => (
              <Row
                key={i.id}
                lead={<Tick kind="item" id={i.id} title={i.name} />}
                title={i.name}
                meta={i.quantity}
                edit={{ name: `Editar: ${i.name}`, title: "Editar item", action: updateItem, fields: <ItemFields i={i} /> }}
              />
            ))}
            {/* The last row of the list on a computer; a phone has the pill. */}
            <li className="pt-3 max-lg:hidden">
              <AddRow action={addToList} label="Adicionar o item">
                {NEW_ITEM}
              </AddRow>
            </li>
          </Rows>
          <Opener phone stays dock="main" label="Novo item">
            <AddMany action={addToList} label="Adicionar o item" of="name">
              {NEW_ITEM}
            </AddMany>
          </Opener>
        </Block>
      }
      right={
        bought.length > 0 ? (
          <Block>
            <Fold label="Ver comprados">
              <Rows>
                {bought.map((i) => (
                  <Row
                    key={i.id}
                    done
                    title={i.name}
                    meta={[i.quantity, dayText(localParts(i.bought_at, timezone).date)].filter(Boolean).join(" · ")}
                    foot={
                      <WaysBack>
                        <NoticeForm action={returnToList} submit={<SubmitButton kind="tonal">Voltar para a lista</SubmitButton>}>
                          <input type="hidden" name="id" value={i.id} />
                        </NoticeForm>
                        <DeleteForm action={deleteItem} id={i.id} />
                      </WaysBack>
                    }
                  />
                ))}
              </Rows>
            </Fold>
          </Block>
        ) : null
      }
    />
  );
}
