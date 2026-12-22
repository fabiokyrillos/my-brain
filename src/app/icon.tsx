import { ImageResponse } from "next/og";

const SIZES = [48, 192, 512];

export function generateImageMetadata() {
  return SIZES.map((side) => ({ id: String(side), size: { width: side, height: side }, contentType: "image/png" }));
}

/** The app's mark: its Tick, in ink on the accent. It fills the middle 60%, so a phone may cut the corners as it likes. */
export function mark(side: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffd23f" }}>
        <svg width={side * 0.6} height={side * 0.6} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="12" fill="#1b1b1f" />
          <path d="M6.6 12.6l3.6 3.6 7.2-7.8" stroke="#ffd23f" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: side, height: side },
  );
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  return mark(Number(await id));
}
