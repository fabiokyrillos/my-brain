"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import type { moneyLine } from "@/lib/account";
import { OFFLINE, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Surface } from "@/components/surface";
import { Unread } from "@/components/unread";
import { hideAmount } from "./actions";
import { tile } from "./tile";

const HIDDEN = "R$ ••••";
const LOOKS = { good: "", plain: "", bad: "text-danger", warning: "text-warning" };
const DOTS = { good: "bg-positive", plain: "bg-control", bad: "bg-danger", warning: "bg-warning" };

type Line = Pick<ReturnType<typeof moneyLine>, "label" | "short" | "state">;

/**
 * The money of the month on Hoje: what is left, in the words of "Resumo", which it leads to, and under it one thing at
 * most, the state when it is not good, or else what asks for attention. `amount`: null when it is hidden on this device,
 * and then the server did not send it. `asks`: how many things ask for attention, null when that could not be read.
 * `resumo`, `attention`: where the two lead.
 */
export function MoneyCard({ label, short, state, amount, asks, resumo, attention }: Line & { amount: string | null; asks: number | null; resumo: string; attention: string }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const [hidden, setHidden] = useOptimistic(amount === null);
  const shown = hidden || amount === null ? null : amount;
  const turn = () => {
    if (pending) return;
    say(null);
    start(async () => {
      // It goes at once; it comes back only with the answer, as it is not here.
      if (shown) setHidden(true);
      await hideAmount(shown !== null).catch(() => say({ error: OFFLINE, retry: turn }));
    });
  };
  const good = !state || state.look === "good";
  return (
    <Surface as="section" aria-label="Dinheiro do mês" pressable room={tile.room} className={`@container relative ${tile.look}`}>
      <Link href={resumo} className="flex flex-col stretch">
        <span className="flex min-h-5 items-center gap-1.5 pr-8 text-meta text-muted">
          {state ? <span aria-hidden className={`size-2.25 shrink-0 rounded-full ${DOTS[state.look]}`} /> : null}
          <span aria-hidden>{short}</span>
          <span className="sr-only">
            {label}
            {state && good ? `, ${state.text}` : ""}
          </span>
        </span>
        <span className="font-display leading-[1.25] font-extrabold whitespace-nowrap" style={{ fontSize: `min(var(--text-title-1), 100cqw / ${((shown ?? HIDDEN).length * 0.58).toFixed(2)})` }}>
          {shown ?? (
            <>
              <span aria-hidden>{HIDDEN}</span>
              <span className="sr-only">valor escondido</span>
            </>
          )}
        </span>
        {good ? null : <span className={`text-meta font-semibold first-letter:uppercase ${LOOKS[state.look]}`}>{state.text}</span>}
        <LinkPending />
      </Link>
      {good && asks ? (
        // Over the link of the tile, with the 44 px of a finger.
        <Link href={attention} className="press relative z-over -my-3 flex items-center gap-1 self-start rounded-field py-3 text-meta font-semibold text-warning desk:-my-1 desk:py-1">
          <Icon name="warning" size={14} stroke={2.4} />
          {asks} a ver
          <LinkPending />
        </Link>
      ) : null}
      {good && asks === null ? <p className="text-meta text-muted">Não li o que pede atenção.</p> : null}
      <IconButton name={shown ? "Esconder o valor" : "Mostrar o valor"} icon={shown ? "eye" : "eyeOff"} size={18} aria-busy={pending} onClick={turn} className="absolute! top-0 right-0 z-over text-muted" />
    </Surface>
  );
}

export const MoneyUnread = () => (
  <Surface as="section" aria-label="Dinheiro do mês" room={tile.room} className={tile.look}>
    <Unread quiet>Não consegui ler quanto sobra no mês.</Unread>
  </Surface>
);
