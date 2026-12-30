"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { type TripCity, BY_DAY, OPEN, WHOLE, WHOLE_LABEL, saidWords } from "@/lib/trip-parts";
import { Row, Rows } from "@/components/block";
import { useCloseSheet } from "@/components/dialog";
import { type Done, OFFLINE, useSay } from "@/components/done-line";
import { Icon, Spinner } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { Notice } from "@/components/notice";
import { Sheet, sheetBody, useSheet } from "@/components/sheet";
import { type SaidPart, putPartBack, setPart } from "./part-actions";

/** What the page says of it, with the way back when something changed. */
export const partDone = (trip: string, done: Exclude<SaidPart, { error: string }>, to: string, cities: TripCity[]): Done => ({
  text: saidWords(done.done, to, cities, done.left),
  undo: done.back.length > 0 ? () => putPartBack(trip, done.back) : undefined,
});

/** Whether what this is in was closed, for an answer that comes after it. */
export function useGone() {
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  return gone;
}

type Bought = {
  trip: string;
  id: string;
  title: string;
  /** Its day and its amount. */
  line: string;
  cities: TripCity[];
  /** Of what it is: a city, `WHOLE` or `OPEN`; and whether a person said so. */
  now: string;
  label: string;
  chosen: boolean;
};

/** Of which city a purchase is, on its line: small to the eye, 44 px to the finger; and the sheet that says another. */
export function PartOf(p: Bought) {
  const { open, opener, show, closed } = useSheet();
  const remember = useLeave(opener);
  return (
    <>
      <button
        ref={opener}
        type="button"
        data-tick={`parte-${p.id}`}
        aria-haspopup="dialog"
        aria-label={`${p.label}: de qual cidade é ${p.title}`}
        onClick={(e) => show(e.currentTarget)}
        className="relative inline-flex max-w-full items-center gap-1 rounded-tag text-left font-semibold text-ink after:absolute after:top-1/2 after:-inset-x-2 after:h-[44px] after:-translate-y-1/2 desk:after:h-7"
      >
        <span className="min-w-0 wrap-anywhere">{p.label}</span>
        <Icon name="down" size={12} stroke={3} />
      </button>
      {open ? (
        <Sheet title={p.title} size="fit" closed={closed} opener={opener}>
          <Choose {...p} remember={remember} />
        </Sheet>
      ) : null}
    </>
  );
}

function Choose({ trip, id, line, cities, now, chosen, remember }: Bought & { remember: () => void }) {
  const close = useCloseSheet();
  const say = useSay();
  const [pending, start] = useTransition();
  const [going, setGoing] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const gone = useGone();

  const press = (to: string) => {
    if (pending) return;
    setGoing(to);
    setProblem(null);
    say(null);
    remember();
    start(async () => {
      const done = await setPart(trip, [id], to).catch(() => ({ error: OFFLINE }));
      // Closed in the meantime: the page says it.
      if ("error" in done) return gone.current ? say(done) : setProblem(done.error);
      close();
      say({ ...partDone(trip, done, to, cities), tick: `parte-${id}` });
    });
  };
  const option = (to: string, name: string, about?: string) => (
    <Row
      key={to}
      alike="whole"
      title={
        <span className="font-semibold">
          {name}
          {to === now ? <span className="sr-only">, é onde está</span> : null}
        </span>
      }
      meta={to === now && !chosen ? "pelo dia da compra" : about}
      onPress={() => press(to)}
      trail={pending && going === to ? <Spinner /> : to === now ? <Icon name="check" stroke={3} /> : null}
    />
  );
  return (
    <div className={sheetBody}>
      <p className="-mt-2 text-label text-muted">{line}</p>
      {problem ? (
        <Notice kind="danger" role="alert">
          {problem}
        </Notice>
      ) : null}
      <Rows label="De qual cidade é">
        {cities.map((c) => option(c.id, c.name, c.days))}
        {option(WHOLE, WHOLE_LABEL, "não conta em nenhuma cidade")}
        {chosen && now !== OPEN ? option(BY_DAY, "Voltar ao dia da compra") : null}
      </Rows>
    </div>
  );
}
