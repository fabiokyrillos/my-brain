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
    <nav className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-b border-neutral-100 bg-white px-4 py-2 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold">My Brain</span>
        <div className="flex items-center gap-4 text-neutral-600">
          {/* The old Casa is another application behind a rewrite: a full page load, not a client navigation. */}
          <a href="/casa" className="underline">
            Casa antiga
          </a>
          <form action={signOut}>
            <button type="submit" className="underline">
              Sair
            </button>
          </form>
        </div>
      </div>
      <div className="flex rounded-lg bg-neutral-100 p-1 sm:gap-1">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`flex-auto rounded-md px-0.5 py-1.5 text-center text-[11px] whitespace-nowrap min-[360px]:text-xs min-[390px]:text-sm sm:px-3 ${active ? "bg-white font-medium shadow-sm" : "text-neutral-600"}`}
            >
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
