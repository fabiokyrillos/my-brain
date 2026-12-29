"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { button } from "./button";
import { useSay } from "./done-line";
import { Icon, type IconName } from "./icons";
import { Notice } from "./notice";
import { PhotoSquare } from "./photo-square";

/** What became of one file: null when it was sent, a line for the person when it was not, or a photo that this browser cannot read. */
export type Sent = string | null | "unreadable";

/** What is said of several files at once, each reason once; `over`: of those beyond the limit. Null when nothing went wrong. */
export function problemsOf(answers: Sent[], over: string | null) {
  const unreadable = answers.filter((a) => a === "unreadable").length;
  const said = new Set(answers.filter((a) => a !== null && a !== "unreadable"));
  if (unreadable > 0) {
    said.add(
      unreadable === 1
        ? "Este navegador não conseguiu ler uma foto (talvez no formato HEIC), e ela não foi enviada. Escolha em JPEG ou PNG."
        : `Este navegador não conseguiu ler ${unreadable} fotos (talvez no formato HEIC), e elas não foram enviadas. Escolha em JPEG ou PNG.`,
    );
  }
  if (over) said.add(over);
  return [...said].join(" ") || null;
}

const FILE_LOOKS = {
  button: button.secondary,
  small: button.tonal,
  /** One of two or three side by side, in a dashed edge. */
  drop: "press inline-flex min-h-field min-w-0 flex-1 basis-28 items-center justify-center gap-2 rounded-field border-2 border-dashed border-control bg-card px-3 text-center text-label",
  /** The only line of a block with nothing in it. */
  line: "press flex min-h-row w-full items-center gap-3 rounded-field border-y border-line text-label",
};
type Chooses = { label: string; accept: string; disabled: boolean; chosen: (files: File[]) => void };

/** One control that chooses files on the device, without sending them. `capture`: it opens the camera, for one photo. */
export function FileChoice({ label, accept, disabled, chosen, look = "button", icon, capture = false, className = "" }: Chooses & { look?: keyof typeof FILE_LOOKS; icon?: IconName; capture?: boolean; className?: string }) {
  return (
    <label className={`${FILE_LOOKS[look]} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${disabled ? "opacity-60" : "cursor-pointer"} ${className}`}>
      {icon ? <Icon name={icon} size={18} /> : null}
      {label}
      <input
        type="file"
        accept={accept}
        {...(capture ? { capture: "environment" as const } : { multiple: true })}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length > 0) chosen(files);
        }}
      />
    </label>
  );
}

const never = () => () => {};
/** The choice of photos of an iPhone has the camera in it. That of Android has none when several may be chosen, so there the camera is a control of its own. */
export const useAndroid = () =>
  useSyncExternalStore(
    never,
    () => /Android/.test(navigator.userAgent),
    () => false,
  );

/** The buttons that choose files on the device, without sending them. `camera`: as in `SendFiles`. */
export function FileButtons({ camera, ...all }: Chooses & { camera?: "phone" | boolean }) {
  return (
    <>
      <FileChoice {...all} />
      {camera ? <FileChoice {...all} label="Tirar foto" accept="image/*" capture className={camera === "phone" ? "desk:hidden" : ""} /> : null}
    </>
  );
}

/** Sends the files chosen one after the other, `room` of them at most, and keeps what is to be said: `sending`, how far it is, and `notice`, which of them did not go and why. */
export function useSending({ one, room, over, short = false, send }: { one: string; room: number; over: (left: number) => string; /** Only the figures of how far it is. */ short?: boolean; send: (file: File) => Promise<Sent> }) {
  const router = useRouter();
  const say = useSay();
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function sendAll(files: File[]) {
    const chosen = files.slice(0, room);
    const answers: Sent[] = [];
    setNotice(null);
    say(null);
    for (const [i, file] of chosen.entries()) {
      setSending(short ? `${i + 1} de ${chosen.length}` : chosen.length === 1 ? one : `Enviando ${i + 1} de ${chosen.length}…`);
      answers.push(await send(file));
    }
    setSending(null);
    setNotice(problemsOf(answers, files.length > room ? over(files.length - room) : null));
    router.refresh();
  }
  return { sending, notice, sendAll };
}

/**
 * The buttons that choose files on the device and send them, several at once, one after the other. `room`: how many more
 * are taken; `over`: what is said of those beyond it. `camera`: a second button that opens the camera, which not every
 * phone offers when several files may be chosen; "phone": not on a computer.
 */
export function SendFiles({
  label,
  accept,
  one,
  room,
  over,
  camera,
  hint,
  square,
  send,
}: {
  label: string;
  accept: string;
  /** What is said while a single one is on its way: "Enviando a foto…". */
  one: string;
  room: number;
  over: (left: number) => string;
  camera?: "phone" | boolean;
  /** What is kept, under the buttons. Not repeated when a notice says the same. */
  hint?: string;
  /** In the place of the buttons, a dashed square among the photos, by this name. */
  square?: string;
  send: (file: File) => Promise<Sent>;
}) {
  const { sending, notice, sendAll } = useSending({ one, room, over, short: Boolean(square), send });

  return (
    <>
      {room > 0 && square ? <PhotoSquare name={square} icon="camera" busy={sending !== null} word={sending ?? undefined} disabled={sending !== null} chosen={(files) => void sendAll(files)} /> : null}
      {room > 0 && !square ? (
        <div className="flex flex-wrap gap-2">
          <FileButtons label={sending ?? label} accept={accept} camera={sending ? false : camera} disabled={sending !== null} chosen={(files) => void sendAll(files)} />
        </div>
      ) : null}
      {notice ? (
        <div className="basis-full">
          <Notice kind="warning" role="status">
            {notice}
          </Notice>
        </div>
      ) : null}
      {hint && !notice?.includes(hint) ? <p className="text-meta text-muted">{hint}</p> : null}
    </>
  );
}
