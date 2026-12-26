import Link from "next/link";
import { button } from "@/components/button";

/** The way to a first launch, from a place of Finanças with nothing in it. Finanças has "Lançar" too, on every page, which is why it is no primary button. */
export const FirstLaunch = ({ label = "Novo lançamento" }: { label?: string }) => (
  <Link href="/financas/novo" className={button.secondary}>
    {label}
  </Link>
);
