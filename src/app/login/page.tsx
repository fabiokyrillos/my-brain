import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar · My Brain" };

export default function LoginPage() {
  return (
    <main id="conteudo" className="mx-auto flex max-w-sm flex-col gap-6 px-6 py-16">
      <p className="font-display text-heading">My Brain</p>
      <h1>Entrar</h1>
      <LoginForm />
    </main>
  );
}
