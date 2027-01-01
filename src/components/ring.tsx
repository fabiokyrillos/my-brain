import { ratio } from "@/lib/chart";

const [SIDE, WIDTH] = [42, 4];
const ROUND = (SIDE - WIDTH) / 2;
const LENGTH = 2 * Math.PI * ROUND;

/** How much of a whole is done, as a ring that begins at its top, with the two numbers in it: `text` in sight, `said` for a screen reader. */
export const Ring = ({ part, whole, text, said }: { part: number; whole: number; text: string; said: string }) => (
  <span className="relative grid size-10.5 shrink-0 place-items-center">
    <svg aria-hidden viewBox={`0 0 ${SIDE} ${SIDE}`} className="absolute inset-0 size-full -rotate-90 fill-none" strokeWidth={WIDTH}>
      <circle cx={SIDE / 2} cy={SIDE / 2} r={ROUND} className="stroke-well" />
      {part > 0 ? <circle data-ring cx={SIDE / 2} cy={SIDE / 2} r={ROUND} className="stroke-night" strokeDasharray={`${ratio(part, whole) * LENGTH} ${LENGTH}`} /> : null}
    </svg>
    {/* Its size is that of the ring, and not of the person's text, which has the same words in the sheet. */}
    <span aria-hidden style={{ fontSize: `${Math.min(12, 46 / text.length)}px` }} className="relative leading-none font-bold">
      {text}
    </span>
    <span className="sr-only">{said}</span>
  </span>
);
