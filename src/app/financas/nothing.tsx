import Link from "next/link";
import { button } from "@/components/button";

/** The way to a first launch, from a place of Finanças with nothing in it. The four tabs have "Lançar" too, which is why it is no primary button. */
export const FirstLaunch = ({ label = "Novo lançamento" }: { label?: string }) => (
  <Link href="/financas/novo" className={button.secondary}>
    {label}
  </Link>
);
