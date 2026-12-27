import type { Metadata } from "next";
import Link from "next/link";
import { button } from "@/components/button";
import { layout, PageHead } from "@/components/page-head";

export const metadata: Metadata = { title: "Página não encontrada · My Brain" };

/** An address that leads nowhere, inside the frame of the app. */
export default function NotFound() {
  return (
    <main id="conteudo" tabIndex={-1} className={layout}>
      <PageHead title="Essa página não existe." />
      <Link href="/" className={`${button.primary} self-start`}>
        Ir para Hoje
      </Link>
    </main>
  );
}
