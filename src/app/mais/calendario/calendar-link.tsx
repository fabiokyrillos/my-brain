"use client";

import { useEffect, useState, useTransition } from "react";
import { Block, Row, Rows, Warned } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Question } from "@/components/dialog";
import { OFFLINE, useSay } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { subscribeAddress } from "@/lib/calendar";
import { deleteLink, makeLink } from "./actions";

/** The block of a link just made, whose heading takes the focus. */
const MADE = "seu-link";

/**
 * The three states of the page: no link, one just made, one made before (`link`, in words). The address of a link is
 * only here, in the memory of the page that made it, until it is left: nothing can show it again.
 */
export function CalendarLink({ link }: { link: { read: string; made: string } | null }) {
  const say = useSay();
  const [address, setAddress] = useState<string | null>(null);
  const [asking, setAsking] = useState<"replace" | "delete" | null>(null);
  const [making, startMaking] = useTransition();
  const [deleting, startDeleting] = useTransition();

  // The button that was pressed is gone: whoever uses the keyboard goes on from the address.
  useEffect(() => {
    if (address) document.querySelector<HTMLElement>(`#${MADE} h2`)?.focus();
  }, [address]);

  const make = (replace: boolean) => {
    say(null);
    startMaking(async () => {
      const made = await makeLink(replace).catch(() => ({ error: OFFLINE }));
      startMaking(() => ("error" in made ? say(made) : setAddress(made.address)));
    });
  };
  const remove = () => {
    say(null);
    startDeleting(async () => {
      const error = await deleteLink().catch(() => OFFLINE);
      startDeleting(() => say(error ? { error } : { text: "Link apagado." }));
      if (!error) document.getElementById("conteudo")?.focus({ preventScroll: true });
    });
  };

  if (address) return <Made address={address} />;
  if (!link)
    return (
      <>
        <p>Veja no calendário do celular o que tem dia marcado aqui. Você cria um link secreto e assina uma vez.</p>
        <Shown />
        <p className="text-muted">Quem tiver o link consegue ver esses títulos sem entrar na conta. Guarde-o como uma senha; dá para trocar quando quiser.</p>
        <WorkButton kind="primary" className="self-start" pending={making} onClick={() => make(false)}>
          Criar meu link
        </WorkButton>
      </>
    );
  return (
    <>
      <Columns
        left={
          <Block on="card" title="Seu link">
            <p>{link.read}</p>
            <p className="text-muted">{link.made}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <WorkButton className="cursor-pointer" pending={making} onClick={() => !deleting && setAsking("replace")}>
                Trocar o link
              </WorkButton>
              <WorkButton kind="text" className="text-danger" pending={deleting} onClick={() => !making && setAsking("delete")}>
                {deleting ? null : <Icon name="bin" size={18} />}
                Apagar o link
              </WorkButton>
            </div>
          </Block>
        }
        right={<Shown />}
      />
      {asking ? (
        <Question
          title={asking === "replace" ? "Trocar o link?" : "Apagar o link?"}
          go={asking === "replace" ? "Trocar" : "Apagar"}
          answer={(yes) => {
            setAsking(null);
            if (yes) (asking === "replace" ? () => make(true) : remove)();
          }}
        >
          {asking === "replace"
            ? "O link de agora para de funcionar. Será preciso assinar de novo em cada aparelho."
            : "O calendário para de receber as novidades. O que já está nele some na próxima busca."}
        </Question>
      ) : null}
    </>
  );
}

const SHOWN = ["Lembretes abertos, na hora de cada um", "Compromissos dos registros", "Datas e aniversários", "Viagens, do primeiro ao último dia", "Vencimentos de documentos e garantias"];

function Shown() {
  return (
    <Block title="O que aparece">
      <Rows>
        {SHOWN.map((what) => (
          <Row key={what} lead={<Icon name="check" size={20} stroke={2.6} />} title={what} />
        ))}
      </Rows>
      <p className="text-meta text-muted">Só o título de cada coisa. Nenhum valor, anexo ou texto de registro.</p>
    </Block>
  );
}

/** On an iPhone, in the words of its own screens. */
const STEPS = ["Toque em “Assinar no iPhone”.", "Em “Detalhes da assinatura”, desligue “Remover alertas”.", "Toque em “Assinar”."];

function Made({ address }: { address: string }) {
  const say = useSay();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      say({ text: "Link copiado." });
    } catch {
      say({ error: "Não consegui copiar. Selecione o link e copie por ele." });
    }
  };
  return (
    <Columns
      left={
        <Block on="card" title="Seu link" id={MADE}>
          <Surface as="p" on="well" className="break-all select-all">
            {address}
          </Surface>
          <p>
            <Warned>Ele só aparece agora. Se perder, é só trocar por outro.</Warned>
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href={subscribeAddress(address)} className={button.primary}>
              Assinar no iPhone
            </a>
            <button type="button" onClick={copy} className={`${button.secondary}`}>
              <Icon name="copy" size={20} />
              Copiar
            </button>
          </div>
        </Block>
      }
      right={
        <>
          <Block on="well" title="No iPhone">
            {/* The numbers inside the lines: with large text a long word needs the whole width. */}
            <ol className="flex list-inside list-decimal flex-col gap-2">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="text-meta text-muted">Sem o passo 2 o calendário mostra tudo, mas não toca.</p>
          </Block>
          <p className="text-muted">O celular busca o link de tempos em tempos. O que é para hoje continua chegando pelo WhatsApp.</p>
        </>
      }
    />
  );
}
