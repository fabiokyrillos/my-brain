"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import type { moneyLine } from "@/lib/account";
import { counted } from "@/lib/text";
import { OFFLINE, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { LinkPending } from "@/components/link-pending";
import { Surface } from "@/components/surface";
import { Unread } from "@/components/unread";
import { hideAmount } from "./actions";

const HIDDEN = "R$ ••••";
const LOOKS = { good: "font-semibold text-positive", plain: "font-semibold", bad: "font-semibold text-danger", warning: "font-semibold text-warning" };

/** The same height for the card, for what stands in its place while it comes, and for its failure. */
export const moneyRoom = "min-h-23 desk:min-h-21";

type Line = Omit<ReturnType<typeof moneyLine>, "amount">;

/**
 * The one line of money of Hoje: what is left in the month, with the words of "Resumo", which it leads to. `amount`: null
 * when it is hidden on this device, and then the server did not send it. `asks`: how many things ask for attention, null
 * when that could not be read. `resumo`, `attention`: where the two lead.
 */
export function MoneyCard({ label, state, amount, asks, resumo, attention }: Line & { amount: string | null; asks: number | null; resumo: string; attention: string }) {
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
  const about = asks === null ? "Não consegui ver o que pede atenção." : null;
  return (
    <Surface as="section" aria-label="Dinheiro do mês" pressable room="py-2 pr-2 pl-4" className={`@container flex items-center gap-2 ${moneyRoom}`}>
      <div className="min-w-0 flex-1">
        <Link href={resumo} className="flex flex-col stretch">
          <span className="text-label font-normal wrap-anywhere text-muted">{label}</span>
          <span className="font-display leading-[1.2] font-extrabold whitespace-nowrap" style={{ fontSize: `min(var(--text-title-1), (100cqw - var(--spacing-icon) - 0.5rem) / ${((shown ?? HIDDEN).length * 0.58).toFixed(2)})` }}>
            {shown ?? (
              <>
                <span aria-hidden>{HIDDEN}</span>
                <span className="sr-only">valor escondido</span>
              </>
            )}
          </span>
          <LinkPending />
        </Link>
        {state || asks || about ? (
          <p className="flex flex-wrap gap-x-1.5 text-label">
            {state ? <span className={`first-letter:uppercase ${LOOKS[state.look]}`}>{state.text}</span> : null}
            {state && (asks || about) ? (
              <span aria-hidden className="text-muted">
                ·
              </span>
            ) : null}
            {asks ? (
              // Over the link of the card, with the 44 px of a finger.
              <Link href={attention} className="press relative z-over -my-3 rounded-field py-3 font-semibold text-warning desk:-my-1 desk:py-1">
                {counted(asks, "pede atenção", "pedem atenção")}
                <LinkPending />
              </Link>
            ) : null}
            {about ? <span className="text-muted">{about}</span> : null}
          </p>
        ) : null}
      </div>
      <IconButton name={shown ? "Esconder o valor" : "Mostrar o valor"} icon={shown ? "eye" : "eyeOff"} aria-busy={pending} onClick={turn} className="z-over text-muted" />
    </Surface>
  );
}

export const MoneyUnread = () => (
  <Surface as="section" aria-label="Dinheiro do mês" room="py-2 px-4" className={`flex flex-col justify-center ${moneyRoom}`}>
    <Unread quiet>Não consegui ler quanto sobra no mês.</Unread>
  </Surface>
);
