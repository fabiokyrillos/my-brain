"use client";

import { useEffect, useRef, useState } from "react";
import { Rows } from "@/components/block";
import { IconButton } from "@/components/icon-button";
import { useLeaveChosen } from "@/components/leave";
import { Notice } from "@/components/notice";
import { FileChoice, type Sent, problemsOf, useAndroid } from "@/components/send-files";
import { FILES_FULL, FILES_HINT, FILES_PER_ENTRY, PHOTO_TYPE } from "@/lib/files";
import { type Parts, partsOf } from "./file-parts";
import { FileRow } from "./file-row";

export const FILE_TYPES = "image/*,application/pdf";
export const hintAt = (count: number) => (count >= FILES_PER_ENTRY ? FILES_FULL : FILES_HINT);
/** "8 de 10", from where it begins to matter. */
export const countAt = (count: number) => (count >= FILES_PER_ENTRY - 2 ? `${count} de ${FILES_PER_ENTRY}` : undefined);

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

/** The files of a new record: "Foto" and "Arquivo", which choose them, side by side, and under them the ones chosen, each with its "x". `fixed`: the record is being saved. */
export function ChosenFiles({ choice: { files, notice, reading, add, remove }, fixed }: { choice: Choice; fixed: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const leaves = useLeaveChosen(box, files);
  const android = useAndroid();
  const hint = hintAt(files.length);
  const choose = { look: "drop", disabled: fixed || reading, chosen: (chosen: File[]) => void add(chosen) } as const;
  return (
    <div ref={box} role="group" aria-label="Anexos" className="flex min-w-0 flex-col gap-1.5">
      {files.length < FILES_PER_ENTRY ? (
        <div className="flex flex-wrap gap-2">
          <FileChoice {...choose} icon="camera" label={reading ? "Lendo…" : "Foto"} accept="image/*" />
          {android ? <FileChoice {...choose} icon="camera" label="Tirar foto" accept="image/*" capture /> : null}
          <FileChoice {...choose} icon="clip" label="Arquivo" accept={FILE_TYPES} />
        </div>
      ) : null}
      {notice ? (
        <Notice kind="warning" role="status">
          {notice}
        </Notice>
      ) : null}
      {notice?.includes(hint) ? null : <p className="text-meta text-muted">{[hint, files.length < FILES_PER_ENTRY && countAt(files.length)].filter(Boolean).join(" ")}</p>}
      {files.length > 0 ? (
        <Rows label="Anexos escolhidos">
          {files.map((f, i) => (
            <FileRow
              key={f.key}
              name={f.name}
              type={f.parts.type}
              size={f.parts.blobs[0].size}
              thumb={f.thumb}
              trail={
                <IconButton
                  name={`Tirar o arquivo ${f.name}`}
                  icon="close"
                  size={20}
                  aria-disabled={fixed}
                  onClick={(e) => {
                    if (fixed) return;
                    if (document.activeElement === e.currentTarget) leaves(i);
                    remove(f);
                  }}
                />
              }
            />
          ))}
        </Rows>
      ) : null}
      <p role="status" className="sr-only">
        {files.length > 0 ? `${files.length} de ${FILES_PER_ENTRY} anexos escolhidos` : ""}
      </p>
    </div>
  );
}
