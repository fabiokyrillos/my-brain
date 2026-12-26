"use client";

import { Notice } from "@/components/notice";
import { Field, inputClass } from "@/components/fields";
import { SubmitButton } from "@/components/submit-button";
import { useProblems } from "@/components/problems";
import { useActionState, useRef } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const form = useRef<HTMLFormElement>(null);
  const problems = useProblems();
  const [state, formAction] = useActionState(async (previous: LoginState, typed: FormData) => {
    const next = await signIn(previous, typed);
    problems.answered(next.error, form.current);
    return next;
  }, initialState);
  const notice = problems.saying(state.error);

  return (
    <form ref={form} action={formAction} noValidate onSubmit={problems.check} className="flex flex-col gap-4">
      <Field label="E-mail">
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Senha">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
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
