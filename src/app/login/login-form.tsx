"use client";

import { button } from "@/components/button";
import { Notice } from "@/components/notice";
import { Checked, Field, inputClass } from "@/components/fields";
import { SubmitButton } from "@/components/submit-button";
import { useProblems } from "@/components/problems";
import { useActionState, useId, useRef, useState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const form = useRef<HTMLFormElement>(null);
  const password = useId();
  const [seen, setSeen] = useState(false);
  const problems = useProblems();
  const [state, formAction] = useActionState(async (previous: LoginState, typed: FormData) => {
    const next = await signIn(previous, typed);
    problems.answered(next.error, form.current);
    return next;
  }, initialState);
  const notice = problems.saying(state.error);

  return (
    <form
      ref={form}
      action={formAction}
      noValidate
      onSubmit={(e) => {
        setSeen(false);
        problems.check(e);
      }}
      className="flex flex-col gap-4"
    >
      <Field label="E-mail">
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Checked>
        <label htmlFor={password} className="text-label">
          Senha
        </label>
        <input id={password} name="password" type={seen ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" spellCheck={false} required className={inputClass} />
        <button type="button" onClick={() => setSeen(!seen)} className={`self-start ${button.text}`}>
          {seen ? "Esconder senha" : "Mostrar senha"}
        </button>
      </Checked>
      {notice ? (
        <Notice id={problems.notice} kind="danger" role="alert">
          {notice}
        </Notice>
      ) : null}
      <SubmitButton kind="primary" waiting="Entrando…" className="min-h-field">
        Entrar
      </SubmitButton>
      {problems.said}
    </form>
  );
}
