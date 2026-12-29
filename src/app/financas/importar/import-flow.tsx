"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { ButtonIcon, button } from "@/components/button";
import { OFFLINE, useSay } from "@/components/done-line";
import { Notice } from "@/components/notice";
import { Surface } from "@/components/surface";
import { Spinner } from "@/components/icons";
import { monthLabel, monthRange } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { MAX_BYTES } from "@/lib/statement";
import type { WithSubcategories } from "../subcategory-field";
import { type ApplyInput, type ApplyResult, type Preview, type PreviewState, applyStatement, previewStatement } from "./actions";
import { FileInput } from "./file-input";
import { Review } from "./review";

const FIRST: PreviewState = { error: null, preview: null };
type Read = { file: File; preview: Preview };
type Imported = Exclude<ApplyResult, { error: string }>;

const preview = async (file: File): Promise<PreviewState> => {
  // The server says the same, but a file that is much larger never gets to it.
  if (file.size > MAX_BYTES) return { error: "O arquivo passa de 300 KB.", preview: null };
  const form = new FormData();
  form.set("file", file);
  return previewStatement(FIRST, form).catch(() => ({ error: OFFLINE, preview: null }));
};

/**
 * Choose the file, review it, import. The file is read as soon as it is chosen, and nothing is written before "Importar".
 * `children`: the imports already made, which a review takes the place of. `today`: the member's day.
 */
export function ImportFlow({ categories, today, children }: { categories: WithSubcategories[]; today: string; children: React.ReactNode }) {
  const say = useSay();
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<Read | null>(null);
  const [failed, setFailed] = useState<{ name: string; error: string } | null>(null);
  const [imported, setImported] = useState<Imported | null>(null);
  const [reading, startReading] = useTransition();
  /** The last import had no answer: nobody knows whether it was made. */
  const unsure = useRef(false);

  const take = (file: File) => {
    if (reading) return;
    say(null);
    startReading(async () => {
      const { error, preview: next } = await preview(file);
      unsure.current = false;
      setImported(null);
      setFailed(error === null ? null : { name: file.name, error });
      setRead(next && { file, preview: next });
    });
  };

  /** Sends the review; what went wrong, or null once it is imported. */
  const send = async (input: ApplyInput): Promise<string | null> => {
    if (!read) return null;
    let result: ApplyResult | null = null;
    if (unsure.current) {
      // It is not sent twice: the file is compared again, and an import that was not there before is that one.
      const again = await preview(read.file);
      if (!again.preview) return again.error;
      if (again.preview.importedBefore !== read.preview.importedBefore) {
        result = { count: null, month: input.rows.map((r) => r.occurred_on).sort().at(-1)!.slice(0, 7) };
        router.refresh();
      }
    }
    result ??= await applyStatement(input).catch(() => null);
    unsure.current = result === null;
    if (result === null) return OFFLINE;
    if ("error" in result) return result.error;
    setImported(result);
    setRead(null);
    return null;
  };

  // A review, a refusal and the end of an import each take the place of what was there: the page starts at its top, and the keyboard with it.
  const place = read ? read.preview.issued : imported ? "imported" : failed ? "failed" : "";
  const was = useRef(place);
  useEffect(() => {
    if (place === was.current) return;
    was.current = place;
    window.scrollTo({ top: 0, behavior: "instant" });
    const [review] = [...(top.current?.querySelectorAll<HTMLElement>("[data-start]") ?? [])].filter((e) => e.checkVisibility());
    review?.focus({ preventScroll: true });
  }, [place]);

  return (
    <div ref={top} className="flex grow flex-col gap-section">
      {read ? (
        // A new preview starts from its own defaults.
        <Review key={read.preview.issued} preview={read.preview} categories={categories} today={today} reading={reading} onFile={take} send={send} />
      ) : (
        <>
          {imported ? (
            <Surface role="status" className="flex flex-col items-start gap-1">
              <p tabIndex={-1} data-start className="font-semibold">
                {imported.count === null ? "Importação feita. Só não consegui contar os lançamentos." : `Importação feita: ${imported.count} ${imported.count === 1 ? "lançamento gravado" : "lançamentos gravados"}.`}
              </p>
              <Link href={listHref(monthRange(imported.month))} className={button.tonal}>
                Ver {monthLabel(imported.month)}
              </Link>
            </Surface>
          ) : null}
          <Start failed={failed} reading={reading} onFile={take} />
          {children}
        </>
      )}
    </div>
  );
}

/** Where the file is chosen, or let go. A file that was refused says why here, by its name. */
function Start({ failed, reading, onFile }: { failed: { name: string; error: string } | null; reading: boolean; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  const id = useId();
  return (
    <Surface
      as="section"
      on="drop"
      data-hovering={over ? "" : undefined}
      onDragOver={(e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e: React.DragEvent<HTMLElement>) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e: React.DragEvent) => {
        e.preventDefault();
        setOver(false);
        const [file] = e.dataTransfer.files;
        if (file) onFile(file);
      }}
      className="flex flex-col items-center gap-3 py-6 text-center"
    >
      <FileInput start={failed !== null} busy={reading} refused={failed !== null} describedBy={`${failed ? `${id}-why ` : ""}${id}`} onFile={onFile} className={button.primary}>
        {reading ? <Spinner /> : <ButtonIcon name="up" />}
        {reading ? "Lendo…" : "Escolher arquivo"}
      </FileInput>
      <p id={id} className="max-w-prose text-label font-normal text-muted">
        O .csv da fatura. Você confere tudo antes de salvar.
      </p>
      {failed ? (
        <div className="w-full max-w-prose text-left">
          <Notice id={`${id}-why`} kind="danger" role="alert">
            <span className="block font-semibold">{failed.name}</span>
            {failed.error}
          </Notice>
        </div>
      ) : null}
    </Surface>
  );
}
