"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { Chooser } from "@/components/chooser";
import { OFFLINE } from "@/components/done-line";
import { Field, lineClass, sideClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { SUBCATEGORY_LENGTH, type Subcategory, findSubcategories } from "@/lib/subcategories";
import { foundWords } from "@/lib/tip-form";
import { addSubcategory } from "./subcategory-actions";

export type WithSubcategories = { id: string; name: string; subcategories: Subcategory[] };

/**
 * "Subcategoria (opcional)", under the category it is of: one of its subcategories, or a new one, made when its pill is
 * pressed and then chosen. A category that has none has only the control that shows the field. Give it the id of the
 * category as its `key`: the choices, and what was typed, are of that one. `value`: an id, or "" for none.
 * With `later` nothing is made here: a new one is chosen by its name (`fresh`), and whoever asks makes it when it is saved.
 */
export function SubcategoryField({ category, value, onChange, legend = "Subcategoria (opcional)", name = "subcategory_id", later }: { category: WithSubcategories | undefined; value: string; onChange: (id: string) => void; legend?: string; name?: string; later?: { fresh: string; onFresh: (name: string) => void; note: (name: string) => string } }) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState(false);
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
        <button type="button" onClick={() => setAsked(true)} className={`${button.text} cursor-pointer self-start`}>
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
      onChange(known.id);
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
      onChange(answer.id);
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

/** Category and subcategory in the dialog of a transaction; `children` stands beside the category. */
export function CategoryFields({ options, value, subcategory, children }: { options: WithSubcategories[]; value: string; subcategory: string; children: React.ReactNode }) {
  const [category, setCategory] = useState(value);
  const [sub, setSub] = useState(subcategory);
  return (
    <>
      <div className={sideClass}>
        <Field label="Categoria">
          <select
            name="category_id"
            value={category}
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
        {children}
      </div>
      <SubcategoryField key={category} category={options.find((c) => c.id === category)} value={sub} onChange={setSub} />
    </>
  );
}
