import type { Metadata } from "next";
import { AddRow } from "@/components/add-row";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Columns, Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { HouseTabs } from "../views";
import { type Session, requireSession } from "@/lib/session";
import { localParts } from "@/lib/time";
import { DATE_KINDS, oneOf } from "@/lib/vocab";
import { type HouseDate, dateText, dayText, daysLeft, kindLabel, readDates, readList, rows } from "@/lib/house";
import { addToList, deleteDate, deleteItem, returnToList, writeDate } from "./actions";
import { ChoresView } from "./chores";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = ["tarefas", "compras", "datas"] as const;
const YEARLY = { "1": "Todo ano", "0": "Uma vez" };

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
      {view === "datas" ? <DatesView dates={await readDates(db)} /> : null}
    </Page>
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
              <Row key={i.id} lead={<Tick kind="item" id={i.id} title={i.name} />} title={i.name} meta={i.quantity} />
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

function DatesView({ dates }: { dates: HouseDate[] }) {
  return (
    <Block title="Datas" opens={{ label: "Nova data", form: <NewDate /> }}>
      {dates.length === 0 ? <Empty>Nenhuma data ainda. Guarde a primeira em “Nova data”.</Empty> : null}
      <Rows>
        {dates.map((d) => (
          <Row
            key={d.date_id}
            lead={<DayMonth date={d.next_on} />}
            title={d.title}
            meta={
              <>
                <span className={d.days_until === 0 ? "font-bold text-ink" : ""}>{daysLeft(d.days_until)}</span> · {dateText(d)} · {kindLabel(d.kind)}
              </>
            }
            edit={{ name: `Editar: ${d.title}`, title: "Editar data", action: writeDate, fields: <DateFields d={d} />, remove: { action: deleteDate, id: d.date_id } }}
          />
        ))}
      </Rows>
    </Block>
  );
}

function NewDate() {
  return (
    <NoticeForm action={writeDate} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <DateFields />
    </NoticeForm>
  );
}

function DateFields({ d }: { d?: HouseDate }) {
  return (
    <>
      <input type="hidden" name="id" value={d?.date_id ?? ""} />
      <Field label="Título">
        <input name="title" defaultValue={d?.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="event_date" defaultValue={d?.event_date} required className={inputClass} />
        </Field>
        <Field label="Repete">
          <Select name="is_yearly" options={YEARLY} value={d?.is_yearly === false ? "0" : "1"} />
        </Field>
        <Field label="Tipo">
          <Select name="kind" options={DATE_KINDS} value={d?.kind ?? "birthday"} />
        </Field>
        <Field label="Avisar quantos dias antes">
          <input
            type="number"
            name="notify_days_before"
            defaultValue={d?.notify_days_before ?? 7}
            required
            min={0}
            max={60}
            className={inputClass}
          />
        </Field>
      </div>
    </>
  );
}
