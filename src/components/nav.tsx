"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions";
import { ButtonIcon, button } from "./button";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";
import { SubmitButton } from "./submit-button";

/** `rail`: only beside the page on a computer; the bar at the foot of a phone has the other four, and the conversation in their middle. */
const ITEMS: { href: string; label: string; icon: IconName; rail?: boolean }[] = [
  { href: "/", label: "Hoje", icon: "today" },
  { href: "/financas", label: "Finanças", icon: "money" },
  { href: "/lar", label: "Casa", icon: "house" },
  { href: "/nos", label: "Nós", icon: "us" },
  { href: "/registros", label: "Registros", icon: "entries", rail: true },
  { href: "/lembretes", label: "Lembretes", icon: "clock", rail: true },
];
const MIDDLE = 2;
const WRITE = "/?escrever=1";

/** The app's navigation, on every page but the sign-in: a bar at the foot of a phone, a rail from 1024 px. */
export function Nav({ member }: { member: React.ReactNode }) {
  const path = usePathname();
  if (path === "/login") return null;
  const under = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <>
      <a href="#conteudo" className="sr-only z-30 rounded-full bg-ink px-5 py-3 text-label text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <nav
        aria-label="Páginas"
        data-bar
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:flex lg:w-(--rail) lg:flex-col lg:overflow-y-auto lg:border-0 lg:bg-surface lg:p-4"
      >
        <p className="px-3 pt-2 pb-6 font-display text-heading max-lg:hidden">My Brain</p>
        <Link href={WRITE} className={`${button.primary} mb-4 max-lg:hidden`}>
          <ButtonIcon name="talk" />
          Conversa
        </Link>
        <ul className="flex justify-around px-1 lg:flex-col lg:gap-1 lg:px-0">
          {ITEMS.map((i, at) => {
            const active = under(i.href);
            const item = (
              <li key={i.href} className={`min-w-0 flex-1 ${i.rail ? "max-lg:hidden" : ""}`}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-nav lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-field lg:px-3 lg:py-2 lg:text-body ${active ? "font-bold text-ink lg:bg-accent" : "text-muted"}`}
                >
                  <span className={`grid h-7.5 w-full max-w-14 place-items-center rounded-full lg:size-auto lg:max-w-none lg:bg-transparent ${active ? "bg-accent" : ""}`}>
                    <Icon name={i.icon} stroke={active ? 2.4 : 1.8} />
                  </span>
                  {/* The bar's names follow the person's text size as far as five fit side by side. */}
                  <span className="max-lg:text-[min(0.75rem,3.9vw)]">{i.label}</span>
                  <LinkPending />
                </Link>
              </li>
            );
            if (at !== MIDDLE) return item;
            return [
              <li key="conversa" className="grid min-w-0 flex-1 place-items-center lg:hidden">
                <Link href={WRITE} aria-label="Abrir a conversa" className="grid size-12 place-items-center rounded-full bg-ink text-accent">
                  <Icon name="talk" stroke={2.2} />
                </Link>
              </li>,
              item,
            ];
          })}
        </ul>
        <form action={signOut} className="mt-auto flex flex-col items-start px-3 pt-6 max-lg:hidden">
          {member}
          <SubmitButton kind="text" waiting="Saindo…">
            Sair
          </SubmitButton>
        </form>
      </nav>
    </>
  );
}
