"use client";

import { FileButtons, SendFiles, type Sent, problemsOf } from "@/components/send-files";
import { useEffect, useRef, useState } from "react";
import { Block, Rows } from "@/components/block";
import { Icon } from "@/components/icons";
import { useLeaveChosen } from "@/components/leave";
import { Notice } from "@/components/notice";
import { FILES_FULL, FILES_HINT, FILES_PER_ENTRY, PHOTO_TYPE } from "@/lib/files";
import { FileRow } from "./file-row";
import { type Parts, partsOf, sendParts } from "./file-parts";

const LOOK = { label: "Anexar arquivo", accept: "image/*,application/pdf", camera: "phone" } as const;
const hintAt = (count: number) => (count >= FILES_PER_ENTRY ? FILES_FULL : FILES_HINT);

/** "Anexar arquivo" of a record that is there: each file goes at once. */
export function AddFiles({ entryId, count }: { entryId: string; count: number }) {
  async function send(file: File): Promise<Sent> {
    const parts = await partsOf(file);
    return "problem" in parts ? parts.problem : sendParts(entryId, file.name, parts);
  }
  return (
    <div className="flex flex-col gap-2 pt-1">
      <SendFiles {...LOOK} one="Enviando o arquivo…" room={FILES_PER_ENTRY - count} over={() => FILES_FULL} hint={hintAt(count)} send={send} />
    </div>
  );
}

/** A file chosen for a record that is not there yet; `thumb` shows a photo, from the device. */
type Chosen = { key: number; name: string; parts: Parts; thumb: string | null };
export type Choice = ReturnType<typeof useChosenFiles>;

/** The files of a new record until it is saved. What is not kept is refused as they are chosen, with the words of a record that is there. */
export function useChosenFiles() {
  const [files, setFiles] = useState<Chosen[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  /** Photos are being made small. */
  const [reading, setReading] = useState(false);
  const keys = useRef(0);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const add = async (all: File[]) => {
    const room = FILES_PER_ENTRY - files.length;
    setReading(true);
    setNotice(null);
    const answers: Sent[] = [];
    const taken: Chosen[] = [];
    for (const file of all.slice(0, room)) {
      const parts = await partsOf(file);
      if ("problem" in parts) {
        answers.push(parts.problem);
        continue;
      }
      const thumb = parts.type === PHOTO_TYPE ? URL.createObjectURL(parts.blobs[1]) : null;
      if (thumb) urls.current.add(thumb);
      taken.push({ key: ++keys.current, name: file.name, parts, thumb });
    }
    setFiles((had) => [...had, ...taken]);
    setNotice(problemsOf(answers, all.length > room ? FILES_FULL : null));
    setReading(false);
  };
  const remove = (file: Chosen) => {
    if (file.thumb) {
      URL.revokeObjectURL(file.thumb);
      urls.current.delete(file.thumb);
    }
    setFiles((had) => had.filter((f) => f !== file));
    setNotice(null);
  };
  return { files, notice, reading, add, remove };
}

/** "Anexos" of a new record: the ones chosen, each with its "x", and the buttons that choose more. `fixed`: the record is being saved. */
export function ChosenFiles({ choice: { files, notice, reading, add, remove }, fixed }: { choice: Choice; fixed: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const leaves = useLeaveChosen(box, files);
  const hint = hintAt(files.length);
  return (
    <div ref={box} className="flex min-w-0 flex-col">
      <Block title="Anexos" count={files.length > 0 ? `${files.length} de ${FILES_PER_ENTRY}` : undefined}>
        {files.length > 0 ? (
          <Rows>
            {files.map((f, i) => (
              <FileRow
                key={f.key}
                name={f.name}
                type={f.parts.type}
                size={f.parts.blobs[0].size}
                thumb={f.thumb}
                trail={
                  <button
                    type="button"
                    aria-label={`Tirar o arquivo ${f.name}`}
                    aria-disabled={fixed}
                    onClick={(e) => {
                      if (fixed) return;
                      if (document.activeElement === e.currentTarget) leaves(i);
                      remove(f);
                    }}
                    className="grid size-11 cursor-pointer place-items-center rounded-full aria-disabled:opacity-60"
                  >
                    <Icon name="close" size={20} />
                  </button>
                }
              />
            ))}
          </Rows>
        ) : null}
        <div className="flex flex-col gap-2 pt-1">
          {files.length < FILES_PER_ENTRY ? (
            <div className="flex flex-wrap gap-2">
              <FileButtons {...LOOK} label={reading ? "Lendo…" : LOOK.label} camera={reading ? false : LOOK.camera} disabled={fixed || reading} chosen={(chosen) => void add(chosen)} />
            </div>
          ) : null}
          {notice ? (
            <Notice kind="warning" role="status">
              {notice}
            </Notice>
          ) : null}
          {notice?.includes(hint) ? null : <p className="text-meta text-muted">{hint}</p>}
        </div>
      </Block>
      <p role="status" className="sr-only">
        {files.length > 0 ? `${files.length} de ${FILES_PER_ENTRY} anexos escolhidos` : ""}
      </p>
    </div>
  );
}
