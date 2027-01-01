/** The app's icons: strokes drawn at `currentColor`, always beside a name in words or inside a named button. */
const PATHS = {
  today: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  money: "M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3M4 7.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 1 4 7.5ZM16 13.5h.01",
  house: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5",
  us: "M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z",
  more: "M6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  entries: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM9 8h6M9 12h6M9 16h3",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 21h4",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  eyeOff: "M4 4l16 16M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.4M6.3 7.3A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  clock: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 7.5V12l3 2",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4.5 20c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  repeat: "M4 12a8 8 0 0 1 14-5l2 2M20 5v4h-4M20 12a8 8 0 0 1-14 5l-2-2M4 19v-4h4",
  pair: "M12 8.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 19c.5-3.1 2.7-4.8 6-4.8s5.5 1.7 6 4.8M15 5.7a3 3 0 0 1 0 5.6M17.5 14.6c2 .6 3.2 2.1 3.5 4.4",
  talk: "M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-5 4v-4.2a2.5 2.5 0 0 1-2-2.3v-7Z",
  about: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  list: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
  grid: "M5.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM14.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM5.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM14.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  up: "M12 19V5M6 11l6-6 6 6",
  sort: "M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  pencil: "M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3",
  bin: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5",
  copy: "M10 9h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 20h-8a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 10 9ZM5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 4h8a1.5 1.5 0 0 1 1.5 1.5V6",
  close: "M6 6l12 12M18 6 6 18",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  danger: "M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3L8.3 3ZM12 7.5v5M12 16.5h.01",
  info: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 11.5V16M12 8h.01",
  warning: "M12 4 2.8 20h18.4L12 4ZM12 10v4M12 17h.01",
  search: "M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM20 20l-4.7-4.7",
  filter: "M4 7h16M7 12h10M10 17h4",
  chart: "M4 20h16M7 16v-5M12 16V5M17 16V9",
  file: "M12 15V4M8 8l4-4 4 4M5 14v5h14v-5",
  pin: "M12 21s-6-5.7-6-11a6 6 0 1 1 12 0c0 5.3-6 11-6 11ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  city: "M4 20V9l6-3v14M10 20V4l10 4v12M3 20h18M14 11h2M14 15h2",
  flight: "M21 4 3 11l6 3 3 6 9-16ZM9 14 21 4",
  lodging: "M4 6v13M4 16h16v3M20 16v-3a3 3 0 0 0-3-3h-6v6M8 12h.01",
  car: "M4 16v-3l2-6h12l2 6v3M4 13h16M4 16h16v3h-3v-3M7 16v3H4v-3",
  ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7ZM14 7v10",
  other: "M12 4v5M12 15v5M4 12h5M15 12h5",
  restaurant: "M7 3v18M4 3v4.5a3 3 0 0 0 6 0V3M17 21V3c-2 1-3 3.5-3 6.5V13h3",
  cafe: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9ZM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3v2.5M12.5 3v2.5",
  bar: "M4 5h16l-8 8-8-8ZM12 13v7M8 20h8",
  outing: "M3 19 9.5 8l4.3 7.2L16 12l5 7H3ZM18 6.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  instagram: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16.8 7.2h.01",
  shuffle: "M4 7h3.5L16 17h4M4 17h3.5l2.3-2.7M13.7 9.7 16 7h4M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5",
  play: "M8 5.5v13l11-6.5L8 5.5Z",
  decided: "M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM8 12.3l2.8 2.8L16 9.5",
  flag: "M6 21V4M6 4.5h12l-2.6 4 2.6 4H6",
  star: "M12 3.8l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6-5.1-2.8-5.1 2.8L8 13.6 3.8 9.7l5.7-.7L12 3.8Z",
  lamp: "M9 17.5v-1.7c0-.9-.5-1.6-1.2-2.3a6 6 0 1 1 8.4 0c-.7.7-1.2 1.4-1.2 2.3v1.7H9ZM10 21h4",
  bookmark: "M7 4h10a1 1 0 0 1 1 1v15.5l-6-4.3-6 4.3V5a1 1 0 0 1 1-1Z",
  clip: "M19.5 11.5l-7.6 7.6a4.7 4.7 0 0 1-6.7-6.7l8-8a3.2 3.2 0 0 1 4.5 4.5l-7.9 7.9a1.6 1.6 0 0 1-2.3-2.3l7-7",
  pdf: "M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5",
  camera: "M4 8h3l1.5-2.5h7L17 8h3v11H4V8ZM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0",
  work: "M5.5 8h13A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-8A1.5 1.5 0 0 1 5.5 8ZM9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8M4 13h16M12 12v2",
  photo: "M4 5h16v14H4zM4 16.5 8.5 11l4 4.5L15 13l5 5M16 9h.01",
} as const;

export type IconName = keyof typeof PATHS;
/** The star of a rating, which is filled (`Stars`). */
export const STAR = PATHS.star;

export function Icon({ name, size = 22, stroke = 2, className = "" }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Spinner({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className={`shrink-0 animate-spin ${className}`}>
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}
