import type { Metadata } from "next";
import { AddRow } from "@/components/add-row";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { HouseTabs } from "../views";
import { type Session, memberName, requireSession } from "@/lib/session";
import { readExpiries } from "@/lib/expiries";
import { localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { dayText, readDates, readList, rows } from "@/lib/house";
import { addToList, deleteItem, returnToList, updateItem } from "./actions";
import { ChoresView } from "./chores";
import { DatesView } from "./dates";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = ["tarefas", "compras", "datas"] as const;

export default async function HousePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const view = oneOf(VIEWS, sp.ver) ?? "tarefas";

  const { supabase: db } = session;

  return (
    <Page>
      <PageHead title="Casa" root />
      <HouseTabs />

      {view === "tarefas" ? <ChoresView session={session} all={sp.inativas === "1"} year={sp.periodo === "12-meses"} /> : null}
      {view === "compras" ? <ShoppingView db={db} timezone={session.timezone} /> : null}
      {view === "datas" ? <Dates db={db} /> : null}
    </Page>
  );
}

async function Dates({ db }: { db: Session["supabase"] }) {
  const [member, dates, expiries] = await Promise.all([memberName(), readDates(db), readExpiries(db)]);
  return <DatesView dates={dates} expiries={member === null ? null : expiries} />;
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

/** The last row of the list: a field and a round "+". */
function NewItem() {
  return (
    <AddRow action={addToList} label="Adicionar o item">
      <input name="name" required maxLength={120} placeholder="Item" aria-label="Item" className={`${inputClass} flex-1 basis-32`} />
      <input name="quantity" maxLength={60} placeholder="Quantidade" aria-label="Quantidade" className={`${inputClass} max-w-full flex-none basis-30`} />
    </AddRow>
  );
}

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
          {open.length === 0 ? <Empty>Nada na lista. Escreva o primeiro item aqui embaixo.</Empty> : null}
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
            <li className="pt-3">
              <NewItem />
            </li>
          </Rows>
        </Block>
      }
      right={
        bought.length > 0 ? (
          <Block>
            <Fold label="Ver comprados">
              <ul className="divide-y divide-line">
                {bought.map((i) => (
                  <li key={i.id} className="flex flex-col gap-1 py-2">
                    <span className="text-muted line-through decoration-1 wrap-anywhere">
                      {i.name}
                      <span className="inline-block w-full text-meta">{[i.quantity, dayText(localParts(i.bought_at, timezone).date)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <NoticeForm action={returnToList} submit={<SubmitButton kind="text">Voltar para a lista</SubmitButton>}>
                        <input type="hidden" name="id" value={i.id} />
                      </NoticeForm>
                      <DeleteForm action={deleteItem} id={i.id} />
                    </div>
                  </li>
                ))}
              </ul>
            </Fold>
          </Block>
        ) : null
      }
    />
  );
}
