"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions";

const LINKS = [
  { href: "/", label: "Hoje" },
  { href: "/registros", label: "Registros" },
  { href: "/lembretes", label: "Lembretes" },
  { href: "/financas", label: "Finanças" },
  { href: "/lar", label: "Casa" },
  { href: "/nos", label: "Nós" },
];

export function Nav() {
  const path = usePathname();
  return (
    // Stays at the top of the screen while the page scrolls; the white band keeps content from showing through.
    <nav className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-b border-line bg-white px-4 py-2 text-meta">
      <div className="flex items-center justify-between">
        <span className="font-bold">My Brain</span>
        <form action={signOut} className="text-muted">
          <button type="submit" className="underline">
            Sair
          </button>
        </form>
      </div>
      <div className="flex rounded-card bg-surface p-1 sm:gap-1">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`flex-auto rounded-field px-0.5 py-1.5 text-center text-[11px] whitespace-nowrap min-[360px]:text-meta min-[390px]:text-meta sm:px-3 ${active ? "bg-white font-bold shadow-sm" : "text-muted"}`}
            >
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
