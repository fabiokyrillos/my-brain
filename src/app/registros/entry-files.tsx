"use client";

import { useRef, useState } from "react";
import { Block, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { Notice } from "@/components/notice";
import { Picture } from "@/components/picture";
import { FileChoice, type Sent, useAndroid, useSending } from "@/components/send-files";
import { Opener } from "@/components/sheet";
import { PHOTO_STAND } from "@/components/stand";
import { formOf } from "@/components/tick";
import { FILES_FULL, FILES_PER_ENTRY, sizeText, storedKind } from "@/lib/files";
import { removeAttachment } from "./actions";
import { FILE_TYPES, countAt, hintAt } from "./add-files";
import { partsOf, sendParts } from "./file-parts";
import { FileRow } from "./file-row";

type Kept = { id: string; file_name: string | null; mime_type: string | null; size_bytes: number | null; url: string | null; thumb: string | null };
/** What shows a photo on the whole screen, brought when one is opened. */
const viewer = () => import("@/components/photo-viewer").then((m) => m.PhotoViewer);

/** "Anexos" of a record: its photos as squares that open on the whole screen, the other files as rows, and what adds to them, each file sent at once. `of`: what the record is called. */
export function EntryFiles({ entryId, of, files }: { entryId: string; of: string; files: Kept[] }) {
  const android = useAndroid();
  const { sending, notice, sendAll } = useSending({
    one: "Enviando o arquivo…",
    room: FILES_PER_ENTRY - files.length,
    over: () => FILES_FULL,
    send: async (file: File): Promise<Sent> => {
      const parts = await partsOf(file);
      return "problem" in parts ? parts.problem : sendParts(entryId, file.name, parts);
    },
  });
  const [open, setOpen] = useState<{ id: string; Viewer: Awaited<ReturnType<typeof viewer>> } | null>(null);
  const [lost, setLost] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const photos = files.filter((f) => storedKind(f.mime_type) !== "pdf");
  const others = files.filter((f) => storedKind(f.mime_type) === "pdf");
  const none = files.length === 0;
  const hint = hintAt(files.length);
  const choose = { look: none ? "line" : "small", disabled: sending !== null, chosen: (chosen: File[]) => void sendAll(chosen) } as const;
  const add =
    files.length < FILES_PER_ENTRY ? (
      <div className={none ? "flex flex-col" : "flex flex-wrap justify-end gap-2"}>
        <FileChoice {...choose} icon={none ? "clip" : "plus"} label={sending ?? (none ? "Adicionar foto ou arquivo" : "Adicionar")} accept={FILE_TYPES} />
        {android && !sending ? <FileChoice {...choose} icon="camera" label="Tirar foto" accept="image/*" capture /> : null}
      </div>
    ) : null;
  const show = async (id: string, from: HTMLElement) => {
    opener.current = from;
    setLost(false);
    await viewer().then(
      (Viewer) => setOpen({ id, Viewer }),
      () => setLost(true),
    );
  };

  return (
    <Block title={none ? undefined : "Anexos"} count={countAt(files.length)} action={none ? undefined : add}>
      {none ? (
        <>
          <h2 className="sr-only">Anexos</h2>
          {add}
        </>
      ) : null}
      {photos.length > 0 ? (
        <ul aria-label="Fotos" className="grid max-w-100 grid-cols-3 gap-2 pb-1">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" data-shows={p.id} aria-haspopup="dialog" aria-label={`Abrir a foto ${i + 1}: ${p.file_name ?? "Foto"}`} onPointerEnter={() => void viewer().catch(() => null)} onClick={(e) => void show(p.id, e.currentTarget)} className="block w-full rounded-field">
                <Picture src={p.thumb} stand={PHOTO_STAND} className="aspect-square w-full rounded-field" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {others.length > 0 ? (
        <Rows>
          {others.map((f) => {
            const name = f.file_name ?? "PDF";
            return (
              <FileRow
                key={f.id}
                name={name}
                type={f.mime_type}
                size={f.size_bytes}
                thumb={f.thumb}
                href={f.url ?? undefined}
                trail={
                  <Opener menu look="more" label={`Mais opções: ${name}`} title={name}>
                    <DeleteForm action={removeAttachment} id={f.id} label="Excluir" confirmLabel="Excluir anexo" also="O arquivo não volta." />
                  </Opener>
                }
              />
            );
          })}
        </Rows>
      ) : null}
      {notice || lost ? (
        <Notice kind="warning" role="status">
          {notice ?? "Não consegui abrir a foto. Confira a conexão e tente de novo."}
        </Notice>
      ) : null}
      {notice?.includes(hint) ? null : <p className="text-meta text-muted">{hint}</p>}
      {open ? (
        <open.Viewer
          photos={photos.map((p) => ({ id: p.id, caption: [p.file_name, p.size_bytes && sizeText(p.size_bytes)].filter(Boolean).join(" · ") || null, url: p.url, thumb: p.thumb }))}
          first={open.id}
          of={of}
          opener={opener}
          closed={() => setOpen(null)}
          remove={async (id) => {
            const answer = await removeAttachment(null, formOf({ id }));
            return typeof answer === "string" ? answer : null;
          }}
        />
      ) : null}
    </Block>
  );
}
