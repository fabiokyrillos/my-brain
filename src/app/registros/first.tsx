import Link from "next/link";
import type { Kind } from "@/lib/vocab";
import { ButtonIcon, button } from "@/components/button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { OpenTalk } from "@/components/shell";
import { KIND_ICONS } from "@/components/stand";

/** How a first record may begin. `text`: the same in the field, where what is left to say is chosen, ready to be typed over. */
const BEGINNINGS: { kind: Kind; words: string; text: string }[] = [
  { kind: "decision", words: "Decidimos…", text: "Decidimos …" },
  { kind: "appointment", words: "Consulta com… hoje", text: "Consulta com … hoje" },
  { kind: "request", words: "Pedi a… que…", text: "Pedi a … que …" },
  { kind: "idea", words: "Uma ideia: …", text: "Uma ideia: …" },
];

/** What stands in the place of the list before the first record. `write`: the address of the form, for who may write one. */
export function First({ write }: { write: string | null }) {
  return (
    <section className="flex flex-col gap-6 rounded-card raised p-5">
      <div className="flex flex-col items-start gap-3">
        <h2 className="text-title-1 font-extrabold">Sua memória começa aqui.</h2>
        <p className="max-w-prose text-muted">Conte na conversa o que você vai querer lembrar depois. Eu guardo com a data, as pessoas e o assunto, e você acha perguntando.</p>
        <OpenTalk to="write" fresh className={button.primary}>
          <ButtonIcon name="talk" />
          Abrir a conversa
        </OpenTalk>
        {write ? (
          <Link href={write} scroll={false} data-new className={`relative ${button.secondary}`}>
            Escrever um registro
            <LinkPending />
          </Link>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <h3>Comece por um destes</h3>
        <ul className="flex flex-col gap-2.5">
          {BEGINNINGS.map(({ kind, words, text }) => (
            <li key={kind}>
              <OpenTalk to="write" fresh text={text} className="press flex min-h-14 w-full items-center gap-3 rounded-field bg-sunken p-2 pr-4 text-left font-semibold">
                <span className="grid size-10 shrink-0 place-items-center rounded-field bg-card">
                  <Icon name={KIND_ICONS[kind]} />
                </span>
                <span className="min-w-0 flex-1">{words}</span>
                <Icon name="right" size={18} className="shrink-0 text-muted" />
              </OpenTalk>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
