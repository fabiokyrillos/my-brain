"use client";

import { Notice } from "@/components/notice";
import { Field, inputClass } from "@/components/fields";
import { SubmitButton } from "@/components/submit-button";
import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="E-mail">
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Senha">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      {state.error ? (
        <Notice kind="danger" role="alert">
          {state.error}
        </Notice>
      ) : null}
      <SubmitButton kind="primary" waiting="Entrando…" className="min-h-12">
        Entrar
      </SubmitButton>
    </form>
  );
}
