"use client";

import { Notice } from "@/components/notice";
import { button } from "@/components/button";
import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-meta">
        E-mail
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-card border border-control px-3 py-2 text-body"
        />
      </label>
      <label className="flex flex-col gap-1 text-meta">
        Senha
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="rounded-card border border-control px-3 py-2 text-body"
        />
      </label>
      {state.error ? (
        <Notice kind="danger" role="alert">
          {state.error}
        </Notice>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={button.primary}
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
