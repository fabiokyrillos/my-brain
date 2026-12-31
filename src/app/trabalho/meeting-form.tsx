"use client";

import { useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { button } from "@/components/button";
import { sayOn } from "@/components/done-line";
import { Field, inputClass, lineClass, pairClass } from "@/components/fields";
import { IconButton } from "@/components/icon-button";
import { LeavePage } from "@/components/leave-page";
import { Notice } from "@/components/notice";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { textProblem } from "@/lib/entries";
import { type Company, type Draft, ITEMS_MAX, ITEM_KINDS, type ItemKind, LOOSE, NAME_MAX, WORK, type WorkPerson, isDemand, meetingHref } from "@/lib/work";
import { type Told, noteMeeting, understand } from "./actions";
import { ITEM_OPTIONS } from "./item-fields";

/** One thing that was understood, while it is corrected. */
type Line = Draft & { key: number };

/**
 * "Anotar reunião": what the member tells, then what the assistant understood of it, one thing at a time, to be corrected.
 * Nothing is saved before "Salvar reunião", but when the assistant does not answer: then the text is kept as it is, and
 * the page of the meeting says so. However many times it is sent, there is one meeting.
 */
export function NoteMeeting({ companies, people, company, now }: { companies: Company[]; people: WorkPerson[]; company: string | null; now: string }) {
  return (
    <LeavePage keeps={{ path: WORK, param: "novo" }}>
      <Form companies={companies} people={people} company={company ?? (companies.length === 1 ? companies[0].id : null)} now={now} />
    </LeavePage>
  );
}

function Form({ companies, people, company, now }: { companies: Company[]; people: WorkPerson[]; company: string | null; now: string }) {
  const router = useRouter();
  const text = useRef<HTMLTextAreaElement>(null);
  const shown = useRef<HTMLHeadingElement>(null);
  /** The meeting that this form makes. */
  const id = useRef<string | null>(null);
  const saved = useRef(false);
  const keys = useRef(0);
  const [done, setDone] = useState(false);
  const [of, setOf] = useState(company ?? "");
  /** What was understood, with what was told then: null while it is being written. */
  const [read, setRead] = useState<{ told: Told; items: Line[] } | null>(null);
  const items = read?.items ?? [];
  const setItems = (change: (all: Line[]) => Line[]) => setRead((r) => r && { ...r, items: change(r.items) });
  const change = (key: number, what: Partial<Draft>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...what } : i)));
  const near = people.filter((p) => !of || p.company_id === of);

  const keep = async (told: Told, drafts: Draft[], said: string) => {
    if (saved.current) return { stays: true };
    const made = await noteMeeting((id.current ??= crypto.randomUUID()), told, drafts);
    if ("error" in made) return made.error;
    saved.current = true;
    setDone(true);
    const page = meetingHref(made.id);
    sayOn(page, { text: [said, made.made].filter(Boolean).join(" ") });
    startTransition(() => router.replace(page));
    return { stays: true };
  };

  const go: NoticeAction = async (_, form) => {
    if (read) {
      if (read.items.some((i) => !i.summary.trim())) return "Escreva o que foi em cada item, ou tire o que não vale.";
      return keep({ ...read.told, title: String(form.get("title") ?? "") }, read.items, "Reunião salva.");
    }
    const get = (name: string) => String(form.get(name) ?? "");
    const told: Told = { company: get("company_id") === LOOSE ? null : get("company_id") || null, title: get("title"), at: get("occurred_at"), people: get("people"), text: get("text") };
    const answer = await understand(told);
    if ("error" in answer) return answer.error;
    if (!answer.items) return keep(told, [], "Reunião salva só com o seu texto: o assistente não respondeu. Você pode adicionar os itens aqui.");
    if (!told.title && answer.title) form.set("title", answer.title);
    setRead({ told: { ...told, title: told.title || answer.title }, items: answer.items.map((i) => ({ ...i, key: keys.current++ })) });
    requestAnimationFrame(() => shown.current?.focus());
    return { stays: true };
  };

  return (
    <div
      data-unsaved={read && !done ? "" : undefined}
      className="flex min-w-0 flex-col narrow:grow desk:max-w-3xl"
      onSubmitCapture={() => text.current?.setCustomValidity(textProblem(text.current.value) ?? "")}
    >
      <NoticeForm strip="page" action={go} className="flex min-w-0 flex-col gap-4 narrow:grow" submit={<Foot read={read !== null} done={done} back={() => setRead(null)} />}>
        <div hidden={read !== null} className={read ? "" : "contents"}>
          <div className={pairClass}>
            <Field label="Empresa">
              <select name="company_id" required={companies.length > 1} value={of} onChange={(e) => setOf(e.target.value)} className={lineClass}>
                {companies.length > 1 ? <option value="">Escolha</option> : null}
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={companies.length > 1 ? LOOSE : ""}>Sem empresa</option>
              </select>
            </Field>
            <Field label="Quando">
              <input type="datetime-local" name="occurred_at" required defaultValue={now} className={lineClass} />
            </Field>
          </div>
          <Field label="Quem estava (separado por vírgula, opcional)">
            <input name="people" autoComplete="off" placeholder={near.length > 0 ? near.slice(0, 3).map((p) => p.name).join(", ") : undefined} className={inputClass} />
          </Field>
        </div>
        <Field label="Título (opcional)">
          <input name="title" maxLength={300} autoComplete="off" className={inputClass} />
        </Field>
        <div hidden={read !== null} className={read ? "" : "contents"}>
          <Field label="Conte como foi">
            <textarea ref={text} data-focus name="text" rows={9} aria-required aria-describedby="conte-o-que" className={inputClass} />
          </Field>
          <p id="conte-o-que" className="text-meta text-muted">
            Conte do seu jeito. O assistente separa o que pediram, o que você prometeu e o que ficou decidido, e você confere antes de salvar.
          </p>
        </div>
        {read ? (
          <section className="flex min-w-0 flex-col gap-3">
            <h2 ref={shown} tabIndex={-1}>
              O que entendi
            </h2>
            {items.length === 0 ? <Notice kind="info">Não achei nada para separar. O seu texto fica guardado inteiro.</Notice> : <p className="text-muted">Confira, corrija ou tire. O seu texto fica guardado inteiro, como você contou.</p>}
            <ul className="flex min-w-0 flex-col gap-3">
              {items.map((i, at) => (
                <Surface as="li" key={i.key} className="flex min-w-0 flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <KindSelect label={`Tipo do item ${at + 1}`} kind={i.kind} choose={(kind) => change(i.key, { kind })} />
                    <IconButton name={`Tirar o item ${at + 1}`} icon="close" onClick={() => setItems((all) => all.filter((x) => x.key !== i.key))} />
                  </div>
                  <textarea aria-label={`O que foi, item ${at + 1}`} rows={2} maxLength={300} value={i.summary} onChange={(e) => change(i.key, { summary: e.target.value })} className={inputClass} />
                  {isDemand(i.kind) ? (
                    <div className={pairClass}>
                      <Field label="Quem pediu">
                        <input maxLength={NAME_MAX} autoComplete="off" value={i.asker} onChange={(e) => change(i.key, { asker: e.target.value })} className={inputClass} />
                      </Field>
                      <Field label="Até quando">
                        <input type="date" min="2000-01-01" max="2199-12-31" value={i.due} onChange={(e) => change(i.key, { due: e.target.value })} className={lineClass} />
                      </Field>
                    </div>
                  ) : null}
                </Surface>
              ))}
            </ul>
            {items.length < ITEMS_MAX ? (
              <button type="button" onClick={() => setItems((all) => [...all, { key: keys.current++, kind: "request", summary: "", asker: "", due: "" }])} className={`self-start ${button.tonal}`}>
                Adicionar item
              </button>
            ) : null}
          </section>
        ) : null}
      </NoticeForm>
    </div>
  );
}

/** What an item is. React empties a form after its action, and a select then shows its first option whatever its value is: it is told again. */
function KindSelect({ label, kind, choose }: { label: string; kind: ItemKind; choose: (kind: ItemKind) => void }) {
  const at = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    const select = at.current!;
    const again = () => queueMicrotask(() => (select.value = kind));
    select.value = kind;
    const { form } = select;
    form?.addEventListener("reset", again);
    return () => form?.removeEventListener("reset", again);
  }, [kind]);
  return (
    <select ref={at} aria-label={label} value={kind} onChange={(e) => choose(e.target.value as ItemKind)} className={lineClass}>
      {ITEM_KINDS.map((k) => (
        <option key={k} value={k}>
          {ITEM_OPTIONS[k]}
        </option>
      ))}
    </select>
  );
}

function Foot({ read, done, back }: { read: boolean; done: boolean; back: () => void }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {read && !done ? (
        <button type="button" disabled={pending} onClick={back} className={button.tonal}>
          Voltar ao texto
        </button>
      ) : null}
      <WorkButton type="submit" kind="primary" pending={pending || done} waiting={read || done ? "Salvando…" : "Lendo o que você contou…"} className="min-h-field narrow:grow">
        {read ? "Salvar reunião" : "Ver o que entendi"}
      </WorkButton>
    </div>
  );
}
