"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { useAreaPages } from "./area-pages";
import { Tally } from "./badge";
import { pendingName } from "./bell";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";
import { useTalk } from "./shell";
import { SubmitButton } from "./submit-button";
import { VersionLink } from "./version";
import { AREAS, type AreaHref, isInside, isUnder } from "@/lib/areas";
import { counted } from "@/lib/text";

const ICONS: Record<AreaHref, IconName> = { "/": "today", "/financas": "money", "/lar": "house", "/nos": "us", "/registros": "entries", "/lembretes": "clock", "/mais": "person" };
/** The four of the bar of a phone, which has the conversation in their middle; the rail of a computer has all but the last, which stands at its foot. */
const BAR = AREAS.slice(0, 4);
const RAIL = AREAS.slice(0, -1);
const MIDDLE = 2;

/** The app's navigation, on every page but the sign-in: a bar at the foot of a phone, a rail on a computer. */
export function Nav({ member }: { member: React.ReactNode }) {
  const path = usePathname();
  const { open, working, news, unseen, pending } = useTalk();
  if (path === "/login") return null;

  const name = news ? `Conversa, ${counted(unseen, "resposta nova", "respostas novas")}` : "Abrir a conversa";
  const here = (href: string) => (isUnder(href, path) ? "page" : undefined);

  return (
    <>
      <a href="#conteudo" className="sr-only z-skip rounded-full bg-night px-5 py-3 text-label text-on-night focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <nav aria-label="Páginas" data-bar data-rail>
        <ul className="fixed inset-x-0 bottom-0 z-bar flex justify-around border-t border-line bg-card px-1 pb-(--safe-bottom) desk:hidden">
          {BAR.map((area, at) => {
            const active = isUnder(area.href, path);
            const item = (
              <li key={area.href} className="min-w-0 flex-1">
                <Link href={area.href} aria-current={here(area.href)} className={`press relative flex min-h-row flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-nav ${active ? "font-bold text-ink" : "text-muted"}`}>
                  <span className={`grid h-7.5 w-full max-w-14 place-items-center rounded-full ${active ? "bg-sun" : ""}`}>
                    <Icon name={ICONS[area.href]} stroke={active ? 2.4 : 1.8} />
                  </span>
                  {/* The names follow the person's text size as far as five fit side by side. */}
                  <span className="fit-nav/3.75">{area.label}</span>
                  <LinkPending />
                </Link>
              </li>
            );
            if (at !== MIDDLE) return item;
            return [
              <li key="conversa" className="grid min-w-0 flex-1 place-items-center">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={name}
                  onClick={(e) => open({ to: news ? "read" : "write", from: e.currentTarget })}
                  // With large text it stops at the room of its fifth of the bar, as the names beside it do.
                  className="relative grid size-[min(3rem,15vw)] place-items-center rounded-full bg-night text-sun"
                >
                  <Icon name="talk" stroke={2.2} />
                  {working ? <span aria-hidden className="absolute -inset-0.5 animate-spin rounded-full border-2 border-transparent border-t-sun" /> : null}
                  {/* An answer that was not seen. */}
                  {news ? <span aria-hidden className="absolute top-0 right-0 size-3 rounded-full bg-on-night ring-2 ring-night" /> : null}
                </button>
              </li>,
              item,
            ];
          })}
        </ul>
        <div className="fixed inset-y-0 left-0 z-bar flex w-(--rail) flex-col gap-6 overflow-y-auto bg-night p-3 text-on-night phone:hidden [&_.text-muted]:text-on-night-muted">
          <p className="px-3 pt-3 font-display text-title-1 font-extrabold">My Brain</p>
          <ul className="flex flex-col gap-0.5">
            {RAIL.map((area) => (
              <li key={area.href}>
                <Suspense fallback={<RailLink area={area} active={isUnder(area.href, path)} />}>
                  <Area area={area} />
                </Suspense>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-col gap-0.5">
            <Link href="/pendencias" aria-label={pendingName(pending)} aria-current={here("/pendencias")} className={railLook(isUnder("/pendencias", path))}>
              <Icon name="bell" size={20} />
              <span className="flex-1">Pendências</span>
              <Tally n={pending} night={!isUnder("/pendencias", path)} />
              <LinkPending />
            </Link>
            <RailLink area={AREAS[AREAS.length - 1]} active={isUnder("/mais", path)} current={path === "/mais"} />
            <form action={signOut} className="flex items-center justify-between gap-2 py-1 pl-3 text-on-night-muted">
              {member}
              <SubmitButton kind="text" waiting="Saindo…" className="px-3">
                Sair
              </SubmitButton>
            </form>
            <VersionLink night className="px-3" />
          </div>
        </div>
      </nav>
    </>
  );
}

const railLook = (active: boolean) => `press relative flex min-h-field shrink-0 items-center gap-3 rounded-card px-3 py-1 ${active ? "bg-sun font-semibold text-ink" : "text-on-night-muted"}`;

/** `current`: whether the area is the page itself, and not only where that is. */
const RailLink = ({ area, active, current = active }: { area: (typeof AREAS)[number]; active: boolean; current?: boolean }) => (
  <Link href={area.href} aria-current={current ? "page" : active ? "true" : undefined} className={railLook(active)}>
    <Icon name={ICONS[area.href]} size={20} stroke={active ? 2.4 : 1.8} />
    {area.label}
    <LinkPending />
  </Link>
);

/** An area of the rail and, while the person is in it, its pages. */
function Area({ area }: { area: (typeof AREAS)[number] }) {
  const { path, asks, pages } = useAreaPages();
  const active = isUnder(area.href, path);
  return (
    <>
      <RailLink area={area} active={active} current={active && !isInside(path, asks) && pages.length === 0} />
      {active && pages.length > 0 ? (
        <ul aria-label={area.label} className="flex flex-col py-1 pl-8">
          {pages.map((page) => (
            <li key={page.label}>
              <Link
                href={page.href}
                prefetch={page.active ? false : undefined}
                aria-current={page.active ? "page" : undefined}
                className={`press relative flex min-h-control items-center rounded-field px-3 ${page.active ? "font-bold text-on-night" : "text-on-night-muted"}`}
              >
                {page.label}
                <LinkPending />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
