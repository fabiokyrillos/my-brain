"use client";

import Link from "next/link";

/** "Limpar" of a filter form: opens the page without filters and drops the choices not sent yet. */
export function ClearLink({ href }: { href: string }) {
  return (
    <Link href={href} onClick={(e) => e.currentTarget.closest("form")?.reset()} className="text-sm text-neutral-600 underline">
      Limpar
    </Link>
  );
}
