"use client";

import { button } from "./button";
import Link from "next/link";

/** "Limpar" of a filter form: shows the page without filters and drops the choices not sent yet. */
export function ClearLink({ href, children = "Limpar" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link href={href} replace scroll={false} onClick={(e) => e.currentTarget.closest("form")?.reset()} className={button.tonal}>
      {children}
    </Link>
  );
}
