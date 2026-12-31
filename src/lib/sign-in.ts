// What the sign-in says when it does not let somebody in, and where it leads when it does. No imports: the page uses it too.

/** `wrong`: the e-mail or the password. `many`: Supabase's own limit of attempts. `silent`: anything else, which tells nothing about the password. */
export type Refusal = "wrong" | "many" | "silent";

export const SAID: Record<Refusal, string> = {
  wrong: "E-mail ou senha incorretos.",
  many: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  silent: "O login não está respondendo agora. Sua senha pode estar certa: tente de novo em alguns minutos.",
};

/** For who has a session that could not be renewed: it is kept. */
export const STILL_IN = "O login não está respondendo agora. Você continua conectado: tente de novo em alguns minutos.";

/** What an error of the sign-in means. Only the service itself says that a password is wrong; a page of HTML, no network or a code we do not know does not. */
export function refusalOf(error: { code?: string; status?: number }): Refusal {
  if (error.code === "invalid_credentials") return "wrong";
  // One of these that is not JSON came from something before the service, and has no status by now (`authAnswers`).
  return error.status === 429 ? "many" : "silent";
}

/** In the address of "Entrar": the page that was asked for when a session could not be renewed. */
export const BACK = "volta";

/** The page to come back to: only one of this app. */
export function backTo(asked: string | null): string {
  if (!asked || !/^\/(?![/\\])/.test(asked)) return "/";
  try {
    const { origin, pathname, search } = new URL(asked, "http://app.invalid");
    return origin === "http://app.invalid" && !pathname.startsWith("//") && pathname !== "/login" ? pathname + search : "/";
  } catch {
    return "/";
  }
}
