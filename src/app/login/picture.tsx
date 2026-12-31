// The picture of "Entrar": a night, a sun with a face and two hands, and houses with their windows lit. Decoration: what it
// shows is said in words by the form too. The sun and the houses are those of Hoje too (`night.tsx`); `sign-in.css` moves
// them; the houses are a layer over the hands.

import { Row, SunBody, Windows } from "@/components/night";

const layer = { "aria-hidden": true, viewBox: "0 0 390 272", preserveAspectRatio: "xMidYMax" } as const;
/** Where each hand covers an eye; the right one is the left one turned over. */
const HANDS = [
  { side: "left", x: 284, turn: 1 },
  { side: "right", x: 320, turn: -1 },
];

const Finger = ({ x, y }: { x: number; y: number }) => <rect x={x} y={y} width="9.6" height="26" rx="4.8" className="finger" />;

export const Sun = () => (
  <svg {...layer} data-sky>
    <g data-body>
      <SunBody />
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
    <Row
      look="far"
      ground={272}
      of={[
        [-300, 140, 70, 56],
        [-150, 136, 110, 56],
        [468, 132, 104, 54],
      ]}
    />
    <Row
      look="near"
      ground={272}
      of={[
        [-10, 156, 96, 62],
        [316, 144, 86, 58],
      ]}
    />
    <Row look="middle" ground={272} of={[[150, 168, 114, 74]]} />
    <Windows
      of={[
        [54, 192, 28, 28],
        [214, 176, 40, 40],
        [356, 204, 26, 26],
      ]}
    />
  </svg>
);
