/** Text without case, accents or outer spaces, for comparing what people type. No imports: the tests run it alone. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();

/** Those whose name has what was typed in it. */
export const named = <T extends { name: string }>(list: T[], typed: string) => list.filter((x) => fold(x.name).includes(fold(typed)));

/** An id of the database: another text in its place, in an address, makes a read fail instead of finding nothing. */
export const isId = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);

/** "1 lugar", "5 lugares": a number counted elsewhere, in words. */
export const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
