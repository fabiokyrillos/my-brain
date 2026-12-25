"use client";

import { useState } from "react";
import { button } from "@/components/button";
import { Notice } from "@/components/notice";
import { EXPORT } from "@/lib/export";

type Props = { href: string; look: "primary" | "secondary"; failed: boolean; children: React.ReactNode };

/**
 * The link to a file, which the browser saves by itself: the page stays, and cannot know when the file is there. One
 * that could not be made leads back here, `failed`, until it is asked for again.
 */
export function Download({ href, look, failed, children }: Props) {
  const [again, setAgain] = useState(false);
  const press = () => {
    if (!failed) return;
    setAgain(true);
    window.history.replaceState(null, "", EXPORT);
  };
  return (
    <>
      {failed && !again ? (
        <Notice kind="danger" role="alert">
          Não consegui montar o arquivo. Tente de novo.
        </Notice>
      ) : null}
      {/* Not a `Link`, which would ask for the file ahead. */}
      <a href={href} onClick={press} className={`${button[look]} self-start`}>
        {children}
      </a>
    </>
  );
}
