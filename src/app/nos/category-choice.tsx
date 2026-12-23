"use client";

import { useState } from "react";
import { Chooser } from "@/components/chooser";
import { CATEGORIES_PER_TIP, CATEGORY_LENGTH, findCategories, foundWords, mostUsed } from "@/lib/tip-form";

/**
 * "Categorias" of a tip: the ones chosen, the most used of the others, and a field that finds one or creates it. `used`:
 * every category in use, those of the most tips first; `value`: those of the tip when it opens. The form sends the ones chosen.
 */
export function CategoryChoice({ used, value = [] }: { used: string[]; value?: string[] }) {
  const [chosen, setChosen] = useState(value);
  const [text, setText] = useState("");
  const { found, count, taken, fresh } = findCategories(used, chosen, text);
  return (
    <Chooser
      legend="Categorias"
      label="Buscar ou criar categoria"
      text={text}
      onText={setText}
      chosen={chosen}
      offered={text.trim() ? found : mostUsed(used, chosen)}
      heading="Mais usadas"
      listed="Mais usadas"
      fresh={fresh}
      taken={taken}
      full={chosen.length >= CATEGORIES_PER_TIP ? `São no máximo ${CATEGORIES_PER_TIP} categorias por dica. Tire uma para escolher outra.` : undefined}
      found={foundWords(count)}
      longest={CATEGORY_LENGTH}
      onChoose={(name) => {
        setChosen([...chosen, name]);
        setText("");
      }}
      onDrop={(name) => setChosen(chosen.filter((c) => c !== name))}
    >
      {chosen.map((c) => (
        <input key={c} type="hidden" name="categories" value={c} />
      ))}
    </Chooser>
  );
}
