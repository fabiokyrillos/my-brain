import "./night.css";

// The night of "Entrar" and of Hoje: one sun, with its face, and one way to draw a house. Decoration: what it shows is said
// in words too. `night.css` colours and moves it; each of the two says where its houses stand.

const EYES = [285, 319];

/** Its body and its face, centred at 302, 78 and with a radius of 46. A mouth is seen when the style of who shows it says so. */
export const SunBody = () => (
  <>
    <circle cx="302" cy="78" r="46" className="fill-sun" />
    <g data-face>
      {EYES.map((x) => (
        <g key={x}>
          <circle cx={x} cy="74" r="10" className="fill-on-night" />
          <g data-look>
            <circle cx={x} cy="74" r="5" className="fill-night" />
            <circle cx={x + 1.8} cy="72" r="1.5" className="fill-on-night" />
          </g>
          <rect data-lid x={x - 10.5} y="63.5" width="21" height="21" rx="10" className="fill-sun" />
        </g>
      ))}
      <g fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-night">
        <path data-mouth="smile" d="M292 98q10 9 20 0" />
        <path data-mouth="sad" d="M293 103q9-8 18 0" />
        <circle data-mouth="oh" cx="302" cy="101" r="3.5" />
        <path data-mouth="laugh" d="M288 92q14 16 28 0Z" strokeLinejoin="round" className="fill-night" />
      </g>
    </g>
  </>
);

/** Where it stands, how wide it is, and the height of its walls and of its roof. */
export type House = readonly [x: number, width: number, walls: number, roof: number];

/** The houses of one colour, on the ground at `ground`. */
export const Row = ({ of, ground, look }: { of: readonly House[]; ground: number; look: "far" | "near" | "middle" }) => (
  <path d={of.map(([x, width, walls, roof]) => `M${x} ${ground}v-${walls}l${width / 2}-${roof} ${width / 2} ${roof}v${walls}Z`).join("")} className={look} />
);

/** Their windows, lit. */
export const Windows = ({ of }: { of: readonly (readonly [x: number, y: number, width: number, height: number])[] }) => (
  <path d={of.map(([x, y, width, height]) => `M${x} ${y}h${width}v${height}h-${width}Z`).join("")} className="fill-sun" />
);

/** The street of Hoje, 186 high: four houses that come again, as far as the widest window goes, and the three of the middle. */
const STREET: House[] = [
  [0, 120, 30, 40],
  [140, 128, 44, 44],
  [280, 140, 26, 44],
  [430, 130, 46, 44],
];
const FAR = [-1780, -1190, -600, 480, 1070].flatMap((from) => STREET.map(([x, ...rest]): House => [from + x, ...rest]));
const layer = { "aria-hidden": true, viewBox: "0 0 390 186", className: "pointer-events-none absolute inset-x-0 bottom-0 h-46.5 w-full overflow-visible" } as const;
/** In the middle of a phone, at the right of a computer. */
const Both = ({ children, ...rest }: { children: React.ReactNode } & Record<`data-${string}`, string>) => (
  <>
    <svg {...layer} {...rest} preserveAspectRatio="xMidYMax" className={`${layer.className} desk:hidden`}>
      {children}
    </svg>
    <svg {...layer} {...rest} preserveAspectRatio="xMaxYMax" className={`${layer.className} phone:hidden`}>
      {children}
    </svg>
  </>
);

/** `share`: how much of the day is done, from 0 to 1; `whole`: all of it is, and there was something. Behind the houses. */
export const RisingSun = ({ share, whole }: { share: number; whole: boolean }) => (
  <Both data-sky="">
    <g data-rise data-whole={whole ? "" : undefined} style={{ "--share": share } as React.CSSProperties}>
      <g transform="translate(300 115) scale(.87) translate(-302 -78)">
        <SunBody />
      </g>
    </g>
  </Both>
);

export const Street = () => (
  <Both data-houses="">
    <Row look="near" ground={186} of={[...FAR, [-10, 132, 36, 44], [352, 112, 30, 38]]} />
    <Row look="middle" ground={186} of={[[128, 132, 42, 46]]} />
    <Windows
      of={[
        [44, 148, 18, 12],
        [184, 136, 20, 18],
        [-404, 140, 18, 14],
        [-994, 140, 18, 14],
        [676, 146, 18, 14],
      ]}
    />
  </Both>
);
