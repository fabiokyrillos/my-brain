"use client";

import { useContext, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { Chooser } from "@/components/chooser";
import { OFFLINE } from "@/components/done-line";
import { Field, lineClass, sideClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { InPane } from "@/components/pane";
import { SUBCATEGORY_LENGTH, type Subcategory, findSubcategories, inOrder } from "@/lib/subcategories";
import { foundWords } from "@/lib/tip-form";
import { addSubcategory } from "./subcategory-actions";

export type WithSubcategories = { id: string; name: string; subcategories: Subcategory[] };

/**
 * "Subcategoria (opcional)", under the category it is of: one of its subcategories, or a new one, made when its pill is
 * pressed and then chosen. A category that has none has only the control that shows the field. Give it the id of the
 * category as its `key`: the choices, and what was typed, are of that one. `value`: an id, or "" for none.
 * `focus`: it opens on its field. With `later` nothing is made here: a new one is chosen by its name (`fresh`), and whoever asks makes it when it is saved.
 */
export function SubcategoryField({ category, value, onChange, legend = "Subcategoria (opcional)", name = "subcategory_id", focus = false, later }: { category: WithSubcategories | undefined; value: string; onChange: (id: string, name?: string) => void; focus?: boolean; legend?: string; name?: string; later?: { fresh: string; onFresh: (name: string) => void; note: (name: string) => string } }) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState(focus);
  /** One was taken away here: the field stays where it was, also in a category that has none. */
  const [dropped, setDropped] = useState(false);
  // Made here: the page that brings them all may come after the answer.
  const [made, setMade] = useState<Subcategory[]>([]);
  const [making, setMaking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  /** Another category was chosen while the new one was being made: it stays made, and is not chosen there. */
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const sent = <input type="hidden" name={name} value={value} />;
  if (!category) return sent;
  const all = [...category.subcategories, ...made.filter((m) => category.subcategories.every((s) => s.id !== m.id))];
  const fresh = later && !value ? later.fresh : "";
  if (all.length === 0 && !asked && !dropped && !fresh) {
    return (
      <>
        {sent}
        <button type="button" onClick={() => setAsked(true)} className={`${button.tonal} self-start`}>
          <Icon name="plus" size={18} />
          Criar subcategoria
        </button>
      </>
    );
  }

  const chosen = (all.find((s) => s.id === value)?.name ?? fresh) || null;
  const offer = findSubcategories(all, chosen, text);
  const choose = (picked: string) => {
    setError(null);
    const known = all.find((s) => s.name === picked);
    if (known) {
      onChange(known.id, known.name);
      setText("");
      return;
    }
    if (later) {
      later.onFresh(picked);
      setText("");
      return;
    }
    setMaking(picked);
    start(async () => {
      const answer = await addSubcategory(category.id, picked).catch(() => ({ error: OFFLINE }));
      if (gone.current) return;
      setMaking(null);
      if ("error" in answer) return setError(answer.error);
      setMade((before) => [...before, answer]);
      onChange(answer.id, answer.name);
      setText("");
    });
  };

  return (
    <Chooser
      legend={legend}
      label="Buscar ou criar"
      text={text}
      onText={setText}
      chosen={chosen ? [fresh ? `${fresh} (nova)` : chosen] : []}
      offered={offer.found}
      listed="Subcategorias"
      fresh={offer.fresh}
      taken={offer.taken}
      found={foundWords(offer.count, "subcategoria")}
      longest={SUBCATEGORY_LENGTH}
      making={making}
      focus={asked}
      onChoose={choose}
      onDrop={() => {
        setDropped(true);
        onChange("");
      }}
    >
      {sent}
      {later && fresh ? <p className="text-meta text-muted wrap-anywhere">{later.note(fresh)}</p> : null}
      {error ? (
        <Notice kind="danger" role="alert">
          {error}
        </Notice>
      ) : null}
    </Chooser>
  );
}

const OTHER = "outra";

/**
 * The same field where it stands in two columns, beside a list: a select with what the category has, and "Criar outra…" at
 * its end, which opens the field above in the place of a row. What is sent is a field of
 * `CategoryFields`, in the place that it has in a dialog too.
 */
function SubcategorySelect({ category, value, onChange }: { category: WithSubcategories | undefined; value: string; onChange: (id: string) => void }) {
  const [making, setMaking] = useState(false);
  /** One made here: the page that brings them all may come after it. */
  const [made, setMade] = useState<Subcategory | null>(null);
  const select = useRef<HTMLSelectElement>(null);
  const back = useRef(false);
  useEffect(() => {
    if (making || !back.current) return;
    back.current = false;
    select.current?.focus({ preventScroll: true });
  }, [making]);
  // Not a controlled select: a form is reset after its action, and that takes such a one to its first option, also when it
  // was just mounted again with what is saved. After an action that failed it is put back here, as it has no name to be
  // filled again by.
  useLayoutEffect(() => {
    const field = select.current;
    const put = () => {
      if (field) field.value = making ? OTHER : value;
    };
    put();
    const form = field?.form;
    const again = () => queueMicrotask(put);
    form?.addEventListener("reset", again);
    return () => form?.removeEventListener("reset", again);
  }, [making, value]);
  const leave = () => {
    back.current = true;
    setMaking(false);
  };
  const all = [...(category?.subcategories ?? []), ...(made && category?.subcategories.every((s) => s.id !== made.id) ? [made] : [])];
  return (
    <>
      <Field label="Subcategoria">
        <select ref={select} defaultValue={value} onChange={(e) => (e.target.value === OTHER ? setMaking(true) : (setMaking(false), onChange(e.target.value)))} className={lineClass}>
          <option value="">Nenhuma</option>
          {inOrder(all).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value={OTHER}>Criar outra…</option>
        </select>
      </Field>
      {making ? (
        <div
          className="col-span-full"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            leave();
          }}
        >
          <SubcategoryField
            focus
            name=""
            category={category}
            value={value}
            onChange={(id, name) => {
              if (id && name) setMade({ id, name });
              onChange(id);
              if (id) leave();
            }}
          />
        </div>
      ) : null}
    </>
  );
}

/** Category and subcategory in the form of a transaction; `children` stands beside the category, or, in a pane, under it. */
export function CategoryFields({ options, value, subcategory, children }: { options: WithSubcategories[]; value: string; subcategory: string; children: React.ReactNode }) {
  const [category, setCategory] = useState(value);
  const [sub, setSub] = useState(subcategory);
  const pane = useContext(InPane);
  const of = options.find((c) => c.id === category);
  const field = (
    <Field label="Categoria">
      <select
        name="category_id"
        // Not `value`: the reset after a save would take it to the first category, and the next save would send that one.
        defaultValue={value}
        onChange={(e) => {
          setCategory(e.target.value);
          setSub("");
        }}
        className={lineClass}
      >
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
  if (pane) {
    return (
      <>
        <div className={sideClass}>
          {field}
          <SubcategorySelect key={category} category={of} value={sub} onChange={setSub} />
        </div>
        {children}
        <input type="hidden" name="subcategory_id" value={sub} />
      </>
    );
  }
  return (
    <>
      <div className={sideClass}>
        {field}
        {children}
      </div>
      <SubcategoryField key={category} category={of} value={sub} onChange={setSub} />
    </>
  );
}
