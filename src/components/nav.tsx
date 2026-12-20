"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Hoje" },
  { href: "/registros", label: "Registros" },
  { href: "/lembretes", label: "Lembretes" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex-1 rounded-md px-3 py-1.5 text-center ${active ? "bg-white font-medium shadow-sm" : "text-neutral-600"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
