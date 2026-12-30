"use client";

import { useRef, useState } from "react";
import { PhotoViewer } from "./photo-viewer";

type Credit = { text: string; href: string } | null;

/** Takes all of the picture that it lies on, and opens it in the viewer. `of`: what it is a photo of. */
export function CoverPhoto({ src, of, credit }: { src: string; of: string; credit?: Credit }) {
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={opener} type="button" data-shows="capa" aria-haspopup="dialog" aria-label={`Abrir a foto: ${of}`} onClick={() => setOpen(true)} className="absolute inset-0 rounded-[inherit] focus-visible:-outline-offset-4 focus-visible:outline-sun" />
      {open ? <PhotoViewer photos={[{ id: "capa", caption: null, url: src, thumb: null }]} first="capa" of={of} credit={credit} opener={opener} closed={() => setOpen(false)} /> : null}
    </>
  );
}

/** Whose photo it is, small, under it. */
export const PhotoCredit = ({ credit, className = "" }: { credit?: Credit; className?: string }) =>
  credit ? (
    <a href={credit.href} target="_blank" rel="noopener noreferrer" className={`press rounded-tag py-1 text-meta text-muted underline underline-offset-4 wrap-anywhere ${className}`}>
      {credit.text}
    </a>
  ) : null;
