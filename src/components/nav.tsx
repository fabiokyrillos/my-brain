"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions";
import { Waiting, pendingName } from "./bell";
import { button } from "./button";
import { Icon, type IconName, Spinner } from "./icons";
import { LinkPending } from "./link-pending";
import { useTalk } from "./shell";
import { SubmitButton } from "./submit-button";
import { VersionLink } from "./version";
import { counted } from "@/lib/text";

/** `rail`: only beside the page on a computer; the bar at the foot of a phone has the other four, and the conversation in their middle. */
const ITEMS: { href: string; label: string; icon: IconName; rail?: boolean }[] = [
  { href: "/", label: "Hoje", icon: "today" },
  { href: "/financas", label: "Finanças", icon: "money" },
  { href: "/lar", label: "Casa", icon: "house" },
  { href: "/nos", label: "Nós", icon: "us" },
  { href: "/registros", label: "Registros", icon: "entries", rail: true },
  { href: "/lembretes", label: "Lembretes", icon: "clock", rail: true },
  { href: "/mais", label: "Conta e mais", icon: "person", rail: true },
];
const MIDDLE = 2;

/** The app's navigation, on every page but the sign-in: a bar at the foot of a phone, a rail from 1024 px. */
export function Nav({ member }: { member: React.ReactNode }) {
  const path = usePathname();
  const { open, close, shown, working, news, unseen, pending } = useTalk();
  if (path === "/login") return null;
  const under = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  const name = news ? `Conversa, ${counted(unseen, "resposta nova", "respostas novas")}` : null;
  const press = (e: React.MouseEvent<HTMLButtonElement>) => open({ to: news ? "read" : "write", from: e.currentTarget });
  /** An answer that was not seen. */
  const dot = news ? <span aria-hidden className="absolute top-0 right-0 size-3 rounded-full bg-on-night ring-2 ring-night" /> : null;

  return (
    <>
      <a href="#conteudo" className="sr-only z-skip rounded-full bg-night px-5 py-3 text-label text-on-night focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <nav
        aria-label="Páginas"
        data-bar
        className="fixed inset-x-0 bottom-0 z-bar border-t border-line bg-card pb-(--safe-bottom) lg:inset-y-0 lg:right-auto lg:flex lg:w-(--rail) lg:flex-col lg:overflow-y-auto lg:border-0 lg:bg-sunken lg:p-4"
      >
        <p className="px-3 pt-2 pb-6 font-display text-title-2 max-lg:hidden">My Brain</p>
        <button
          type="button"
          aria-pressed={shown}
          aria-label={name ?? undefined}
          aria-keyshortcuts="Control+J Meta+J"
          title="Ctrl + J"
          onClick={(e) => (shown && !news ? close() : press(e))}
          className={`relative ${button.primary} mb-4 shrink-0 max-lg:hidden`}
        >
          <span className="text-sun">{working ? <Spinner /> : <Icon name="talk" size={20} stroke={2.6} />}</span>
          Conversa
          {dot}
        </button>
        <ul className="flex justify-around px-1 lg:flex-col lg:gap-1 lg:px-0">
          {ITEMS.map((i, at) => {
            const active = under(i.href);
            const item = (
              <li key={i.href} className={`min-w-0 flex-1 ${i.rail ? "max-lg:hidden" : ""}`}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={`press relative flex min-h-13 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-nav lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-field lg:px-3 lg:py-2 lg:text-body ${active ? "font-bold text-ink lg:bg-sun" : "text-muted"}`}
                >
                  <span className={`grid h-7.5 w-full max-w-14 place-items-center rounded-full lg:size-auto lg:max-w-none lg:bg-transparent ${active ? "bg-sun" : ""}`}>
                    <Icon name={i.icon} stroke={active ? 2.4 : 1.8} />
                  </span>
                  {/* The bar's names follow the person's text size as far as five fit side by side. */}
                  <span className="max-lg:fit-nav/3.9">{i.label}</span>
                  <LinkPending />
                </Link>
              </li>
            );
            if (at !== MIDDLE) return item;
            return [
              <li key="conversa" className="grid min-w-0 flex-1 place-items-center lg:hidden">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={name ?? "Abrir a conversa"}
                  onClick={press}
                  // With large text it stops at the room of its fifth of the bar, as the names beside it do.
                  className="relative grid size-[min(3rem,15vw)] place-items-center rounded-full bg-night text-sun"
                >
                  <Icon name="talk" stroke={2.2} />
                  {working ? <span aria-hidden className="absolute -inset-0.5 animate-spin rounded-full border-2 border-transparent border-t-sun" /> : null}
                  {dot}
                </button>
              </li>,
              item,
            ];
          })}
        </ul>
        <Link
          href="/pendencias"
          aria-label={pendingName(pending)}
          aria-current={under("/pendencias") ? "page" : undefined}
          className={`press relative mt-auto flex min-h-11 shrink-0 items-center gap-3 rounded-field px-3 py-2 max-lg:hidden ${under("/pendencias") ? "bg-sun font-bold text-ink" : "text-muted"}`}
        >
          <Icon name="bell" stroke={under("/pendencias") ? 2.4 : 1.8} />
          <span className="flex-1">Pendências</span>
          <Waiting n={pending} />
          <LinkPending />
        </Link>
        <form action={signOut} className="flex flex-col items-start px-3 pt-4 max-lg:hidden">
          {member}
          <SubmitButton kind="tonal" waiting="Saindo…">
            Sair
          </SubmitButton>
        </form>
        <VersionLink className="px-3 max-lg:hidden" />
      </nav>
    </>
  );
}
