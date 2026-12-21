/** Text without case, accents or outer spaces, for comparing what people type. No imports: the tests run it alone. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
