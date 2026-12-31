// The picture of "Entrar": a night, a sun with a face and two hands, and houses with their windows lit. Decoration: what it
// shows is said in words by the form too. `sign-in.css` colours and moves it; the houses are a layer over the hands.

const layer = { "aria-hidden": true, viewBox: "0 0 390 272", preserveAspectRatio: "xMidYMax" } as const;
const EYES = [285, 319];
/** Where each hand covers an eye; the right one is the left one turned over. */
const HANDS = [
  { side: "left", x: 284, turn: 1 },
  { side: "right", x: 320, turn: -1 },
];

const Finger = ({ x, y }: { x: number; y: number }) => <rect x={x} y={y} width="9.6" height="26" rx="4.8" className="finger" />;

export const Sun = () => (
  <svg {...layer} data-sky>
    <g data-body>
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
        </g>
      </g>
      {HANDS.map(({ side, x, turn }) => (
        <g key={side} transform={`translate(${x} 77)`}>
          <g data-hand={side}>
            <g transform={`scale(${turn} 1) rotate(20)`}>
              <path d="M-9 16h18l3 130h-24Z" className="palm" />
              <g data-fingers="outer">
                <Finger x={-19} y={-10} />
                <Finger x={-9.6} y={-14} />
              </g>
              <g data-fingers="inner">
                <Finger x={0} y={-15} />
                <Finger x={9.4} y={-11} />
              </g>
              <path d="M-19 9q0-3 3-3h32q3 0 3 3v5q0 17-19 17t-19-17Z" className="palm" />
              <path d="M17 20q9-1 9-9" fill="none" strokeWidth="9" strokeLinecap="round" className="thumb" />
            </g>
          </g>
        </g>
      ))}
    </g>
  </svg>
);

/** Whole at any width: what is beyond its box shows where there is room. No light passes through them, as the hands rest behind. */
export const Houses = () => (
  <svg {...layer} data-houses>
    <path d="M-300 272v-70l70-56 70 56v70ZM-150 272v-110l68-56 68 56v110ZM468 272v-104l66-54 66 54v104Z" className="far" />
    <path d="M-10 272v-96l78-62 78 62v96ZM316 272v-86l72-58 72 58v86Z" className="near" />
    <path d="M150 272V158l84-74 84 74v114Z" className="middle" />
    <path d="M54 192h28v28H54ZM214 176h40v40h-40ZM356 204h26v26h-26Z" className="fill-sun" />
  </svg>
);
