"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { button } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { useSay } from "@/components/done-line";
import { followSaved } from "@/components/motion";
import { LinkPending } from "@/components/link-pending";
import { FormShape, Shapes } from "@/components/shapes";
import { Notice } from "@/components/notice";
import { inPlace } from "@/components/over";
import { Sheet, WholeSheet, sheetBody } from "@/components/sheet";
import { type Launched, blankTransaction, removeLaunched } from "./actions";
import { IMPORT } from "./money-ways";
import { type Blank, NewTransactionForm } from "./novo/new-form";

const PAGE = "/financas/novo";

/** Opens the form of a launch over the page, for any link to it that is pressed here; opened in another tab, the link leads to its page. */
export function Launcher() {
  const [asked, setAsked] = useState<{ search: string; turn: number } | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // Before the page hears of it: the link is not followed.
    const press = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link || link.pathname !== PAGE || link.origin !== location.origin || link.target === "_blank") return;
      if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      // The dialog that it is in goes first, with its question when it has one.
      inPlace((from) => {
        opener.current = from ?? link;
        setAsked((last) => ({ search: link.search, turn: (last?.turn ?? 0) + 1 }));
      });
    };
    window.addEventListener("click", press, true);
    return () => window.removeEventListener("click", press, true);
  }, []);

  return asked ? (
    <Sheet
      key={asked.turn}
      title="Novo lançamento"
      wide
      // A computer has it beside "Lançar".
      aside={
        <Link href={IMPORT.href} className={`relative desk:hidden ${button.tonal}`}>
          {IMPORT.label}
          <LinkPending />
        </Link>
      }
      closed={() => setAsked(null)}
      opener={opener}
    >
      <Launch search={asked.search} />
    </Sheet>
  ) : null;
}

function Launch({ search }: { search: string }) {
  const [blank, setBlank] = useState<Blank | "failed">();
  const [tries, setTries] = useState(0);
  const close = useCloseSheet();
  const say = useSay();
  useEffect(() => {
    let gone = false;
    const keep = (read: Blank | null) => {
      if (!gone) setBlank(read ?? "failed");
    };
    blankTransaction(search).then(keep, () => keep(null));
    return () => {
      gone = true;
    };
  }, [search, tries]);

  if (blank === "failed")
    return (
      <div className={`${sheetBody} items-start`}>
        <Notice kind="danger" role="alert">
          Não consegui abrir o formulário agora.
        </Notice>
        <button
          type="button"
          onClick={() => {
            setBlank(undefined);
            setTries(tries + 1);
          }}
          className={button.secondary}
        >
          Tentar de novo
        </button>
      </div>
    );
  if (!blank)
    return (
      <div className={sheetBody}>
        <Shapes page="o formulário">
          <FormShape fields={5} />
        </Shapes>
      </div>
    );
  // The page under it stays, and has what was launched in it.
  const launched = ({ to, text, ids, plan }: Launched) => {
    close();
    followSaved(null);
    say({ text, undo: () => removeLaunched(ids, plan), more: { label: "Ver", href: to } });
  };
  return (
    <WholeSheet value>
      <NewTransactionForm {...blank} launched={launched} />
    </WholeSheet>
  );
}
