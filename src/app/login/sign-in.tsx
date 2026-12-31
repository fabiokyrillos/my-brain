"use client";

import "./sign-in.css";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { Checked, Field, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { Again, Notice } from "@/components/notice";
import { useProblems } from "@/components/problems";
import { WorkButton } from "@/components/submit-button";
import { BACK, type Refusal, SAID, STILL_IN, backTo } from "@/lib/sign-in";
import { signIn } from "./actions";
import { Houses, Sun } from "./picture";

/** What the sun shows, beside what the fields that have the focus do to it (`sign-in.css`): nothing, that it is sent, a refusal, that they are in. */
type Mood = "calm" | "sending" | "in" | Refusal;
/** The eyes of the sun go no further. */
const FURTHEST = 24;
const press = (e: React.MouseEvent) => e.preventDefault();

/**
 * "Entrar". `away`: there is a session, which could not be renewed. The night over the picture on a phone and beside the
 * form on a computer. The picture knows only how long the e-mail is and whether the password is shown.
 */
export function SignIn({ away, demo }: { away: boolean; demo: boolean }) {
  const [mood, setMood] = useState<Mood>(away ? "silent" : "calm");
  const [seen, setSeen] = useState(false);
  const [length, setLength] = useState(0);

  return (
    <main id="conteudo" data-mood={mood} data-seen={seen || undefined} style={{ "--typed": length } as React.CSSProperties} className="flex min-h-dvh flex-col bg-night desk:grid desk:grid-cols-2">
      <div data-picture className="relative shrink-0 overflow-hidden">
        <Sun />
        <Houses />
        <p className="relative px-6 pt-[calc(var(--safe-top)+1.5rem)] font-display text-title-1 font-extrabold text-on-night desk:p-10">My Brain</p>
      </div>
      <div data-side className="relative -mt-6 flex flex-1 flex-col rounded-t-panel bg-paper px-6 pt-8 pb-[calc(var(--safe-bottom)+2rem)] desk:mt-0 desk:justify-center desk:rounded-none">
        <div data-stack className="mx-auto flex w-full max-w-sm flex-col gap-6">
          <h1>{away ? "Só um momento" : "Entrar"}</h1>
          {away ? <Away /> : <Form mood={mood} setMood={setMood} seen={seen} setSeen={setSeen} setLength={setLength} />}
          {demo ? <p className="text-meta text-muted">Demonstração: tudo aqui é inventado.</p> : null}
        </div>
      </div>
    </main>
  );
}

function Away() {
  const [pending, setPending] = useState(false);
  return (
    // To the page that was asked for: the proxy asks again who it is, and leads here again when nobody answers.
    <Notice kind="warning" role="alert" action={<Again pending={pending} onPress={() => (setPending(true), window.location.replace(backTo(new URLSearchParams(window.location.search).get(BACK))))} />}>
      {STILL_IN}
    </Notice>
  );
}

function Form({ mood, setMood, seen, setSeen, setLength }: { mood: Mood; setMood: (mood: Mood) => void; seen: boolean; setSeen: (seen: boolean) => void; setLength: (length: number) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [pending, start] = useTransition();
  const problems = useProblems();
  const refusal = mood === "wrong" || mood === "many" || mood === "silent" ? mood : null;
  const notice = problems.saying(refusal && SAID[refusal]);
  useInSight(form);

  const send = (typed: FormData) => {
    if (busy.current) return;
    busy.current = true;
    setSeen(false);
    setMood("sending");
    // The keyboard of a phone goes, and Tab begins again at the e-mail.
    form.current?.focus({ preventScroll: true });
    start(async () => {
      let answer: Refusal = "silent";
      try {
        answer = await signIn(typed);
      } catch (error) {
        try {
          unstable_rethrow(error);
        } catch (leads) {
          // They are in: the next page is on its way, and does not wait for the sun.
          setMood("in");
          throw leads;
        }
        // Not even the app was reached.
      }
      busy.current = false;
      setMood(answer);
      if (answer === "wrong") problems.together([email.current!, password.current!]);
      else problems.clear();
    });
  };

  return (
    <form
      ref={form}
      tabIndex={-1}
      // For what is sent before the page is ready; after that `onSubmit` sends it, as React empties a form that its action sent.
      action={send}
      noValidate
      onSubmit={(e) => {
        const typed = new FormData(e.currentTarget);
        const whole = problems.check(e);
        e.preventDefault();
        if (whole) send(typed);
        else setMood("calm");
      }}
      onInput={() => {
        if (!refusal) return;
        setMood("calm");
        problems.clear();
      }}
      className="flex flex-col gap-4 outline-none"
    >
      <Field label="E-mail">
        <input ref={email} data-mail name="email" type="email" autoComplete="email" required onInput={(e) => setLength(Math.min(e.currentTarget.value.length, FURTHEST))} onFocus={(e) => setLength(Math.min(e.currentTarget.value.length, FURTHEST))} className={inputClass} />
      </Field>
      <Checked>
        <label htmlFor="senha" className="text-label">
          Senha
        </label>
        <div className="relative">
          <input ref={password} id="senha" data-secret name="password" type={seen ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={`${inputClass} pr-[48px]!`} />
          <Eye seen={seen} setSeen={setSeen} field={password} />
        </div>
      </Checked>
      {notice ? (
        <Notice id={problems.notice} kind={refusal && refusal !== "wrong" ? "warning" : "danger"} role="alert">
          {notice}
        </Notice>
      ) : null}
      {/* A press that took the focus from the field would let the page grow, and move the button from under the finger. */}
      <div onMouseDown={press} className="grid">
        <WorkButton type="submit" kind="primary" pending={pending} waiting="Entrando…" className="min-h-field">
          Entrar
        </WorkButton>
      </div>
      {problems.said}
    </form>
  );
}

/** Shows or hides what was typed in `field`, which keeps the focus and the caret. */
function Eye({ seen, setSeen, field }: { seen: boolean; setSeen: (seen: boolean) => void; field: React.RefObject<HTMLInputElement | null> }) {
  return (
    <button
      type="button"
      data-secret
      aria-label={seen ? "Esconder senha" : "Mostrar senha"}
      aria-pressed={seen}
      onMouseDown={press}
      onClick={(e) => {
        const input = field.current!;
        const { selectionStart, selectionEnd } = input;
        // By the keyboard, the focus stays on the eye.
        if (e.detail > 0) input.focus({ preventScroll: true });
        flushSync(() => setSeen(!seen));
        const putBack = () => document.activeElement === input && input.setSelectionRange(selectionStart, selectionEnd);
        putBack();
        // Chromium takes the caret to the start once it has drawn the field in its other kind.
        requestAnimationFrame(putBack);
      }}
      className="absolute inset-y-0 right-0 grid w-[44px] place-items-center rounded-field text-muted after:absolute after:inset-x-0 after:-inset-y-1"
    >
      <Icon name={seen ? "eyeOff" : "eye"} size={22} />
    </button>
  );
}

/** Once the keyboard of a phone is up or gone: the page at its top when all of the form fits over it, else the field in use in sight. */
function useInSight(form: React.RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const settle = () => {
      const field = document.activeElement;
      if (!(field instanceof HTMLInputElement) || !form.current?.contains(field)) return;
      if (form.current.getBoundingClientRect().bottom + window.scrollY <= view.height) window.scrollTo(0, 0);
      else field.scrollIntoView({ block: "nearest" });
    };
    view.addEventListener("resize", settle);
    return () => view.removeEventListener("resize", settle);
  }, [form]);
}
