"use client";

import { Icon, type IconName, Spinner } from "./icons";

/** A dashed square, as large as a small photo, that chooses photos on the device; with `camera`, that takes one, which only a phone has. `word`: what it shows under its icon, or a spinner with it while it works (`busy`). */
export function PhotoSquare({ name, word, icon, camera = false, disabled = false, busy = false, chosen }: { name: string; word?: string; busy?: boolean; icon: IconName; camera?: boolean; disabled?: boolean; chosen: (files: File[]) => void }) {
  return (
    <label
      className={`press relative flex size-18 shrink-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-field border-2 border-dashed border-control bg-card text-meta has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${disabled ? "opacity-60" : "cursor-pointer"} ${camera ? "desk:hidden" : ""}`}
    >
      {busy ? <Spinner size={22} /> : <Icon name={icon} size={22} />}
      {word ? (
        <span aria-hidden={!busy} role={busy ? "status" : undefined} className="max-w-full truncate px-1 fit-meta/4.75">
          {word}
        </span>
      ) : null}
      <input
        type="file"
        aria-label={name}
        accept="image/*"
        {...(camera ? { capture: "environment" as const } : { multiple: true })}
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
