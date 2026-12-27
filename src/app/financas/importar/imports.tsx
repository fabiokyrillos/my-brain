"use client";

import { useId, useRef, useState } from "react";
import { lineAmount } from "@/components/amount-row";
import { Row } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { IconButton } from "@/components/icon-button";
import { undoImport } from "./actions";

/** One statement already imported. Its "⋯" opens in place: when it was imported, by whom and from which file, and what undoes it. */
export function ImportRow({ id, name, due, meta, total, about, also }: { id: string; name: string; /** The whole day, for the name of its control. */ due: string; meta: string; total: string | null; about: string; also: string }) {
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const panel = useId();
  return (
    <Row
      title={name}
      meta={meta}
      trail={total === null ? <span className="text-meta text-muted">sem o total</span> : <span className={`font-semibold whitespace-nowrap ${lineAmount}`}>{total}</span>}
      control={<IconButton ref={more} icon="more" name={`Mais opções: ${name}, vence em ${due}`} aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} />}
      foot={
        <div
          id={panel}
          hidden={!open}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            setOpen(false);
            more.current?.focus();
          }}
          className="flex flex-col gap-2 pt-1 pb-2 [&[hidden]]:hidden"
        >
          <p className="text-meta text-muted">{about}</p>
          <DeleteForm action={undoImport} id={id} label="Desfazer importação" confirmLabel="Confirmar e desfazer" also={also} said="Importação desfeita." />
        </div>
      }
    />
  );
}
