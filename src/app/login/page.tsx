import type { Metadata, Viewport } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar · My Brain" };
/** The top of the phone goes on with the night of the picture. */
export const viewport: Viewport = { themeColor: "#221b36" };

/** The night over the picture on a phone and beside the form on a computer; the form is on the paper. */
export default function LoginPage() {
  return (
    <main id="conteudo" className="flex min-h-dvh flex-col bg-night desk:grid desk:grid-cols-2">
      <div className="relative h-[calc(min(17rem,34dvh)+var(--safe-top))] shrink-0 overflow-hidden desk:h-auto">
        <Houses />
        <p className="relative px-6 pt-[calc(var(--safe-top)+1.5rem)] font-display text-title-1 font-extrabold text-on-night desk:p-10">My Brain</p>
      </div>
      <div className="relative -mt-6 flex flex-1 flex-col rounded-t-panel bg-paper px-6 pt-8 pb-[calc(var(--safe-bottom)+2rem)] desk:mt-0 desk:justify-center desk:rounded-none">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
          <h1>Entrar</h1>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}

/** Night, sun and three houses with their windows lit, whole at any width: what is beyond its box shows where there is room. */
const Houses = () => (
  <svg aria-hidden viewBox="0 0 390 272" preserveAspectRatio="xMidYMax" className="absolute inset-0 size-full overflow-visible">
    <circle cx="302" cy="78" r="46" className="fill-sun" />
    <path d="M-10 272v-96l78-62 78 62v96ZM316 272v-86l72-58 72 58v86Z" className="fill-on-night/12" />
    <path d="M150 272V158l84-74 84 74v114Z" className="fill-night" />
    <path d="M150 272V158l84-74 84 74v114Z" className="fill-on-night/20" />
    <path d="M54 192h28v28H54ZM214 176h40v40h-40ZM356 204h26v26h-26Z" className="fill-sun" />
  </svg>
);
