import { useSyncExternalStore } from "react";
import { type AreaHref, isOf } from "@/lib/areas";
import { SCENES, type SceneArea, sceneOf } from "@/lib/scenes";
import { still } from "./play";

/** The area just pressed, in the bar or the rail, until the app is there: it has the look of the one in use at once. */
let pressed: AreaHref | null = null;
let listeners: (() => void)[] = [];
const put = (area: AreaHref | null) => {
  if (pressed === area) return;
  pressed = area;
  for (const tell of listeners) tell();
};
const listen = (tell: () => void) => {
  listeners.push(tell);
  return () => void (listeners = listeners.filter((other) => other !== tell));
};
export const usePressedArea = () => useSyncExternalStore(listen, () => pressed, () => null);

/** The router goes somewhere: another area, or back, and what was pressed no longer says where. */
export const heads = (url: string, type: string) => {
  if (pressed && (type === "traverse" || !isOf(pressed, new URL(url, location.href).pathname))) put(null);
};
/** The app is at an address; one on its way to what was pressed after it changes nothing. */
export const reached = (path: string) => {
  if (pressed && (isOf(pressed, path) || !sceneOf(path))) put(null);
};

/** Each in its way, once: the sun turns, the wallet rocks, the house jumps, the heart beats. */
const WAYS: Record<SceneArea, [Keyframe[], KeyframeAnimationOptions]> = {
  "/": [[{ transform: "rotate(-120deg) scale(0.6)" }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(0.3, 1.3, 0.5, 1)" }],
  "/financas": [[{ transform: "none" }, { offset: 0.2, transform: "translateY(-5px) rotate(-12deg)" }, { offset: 0.5, transform: "translateY(1px) rotate(7deg)" }, { offset: 0.75, transform: "rotate(-3deg)" }, { transform: "none" }], { duration: 500 }],
  "/lar": [[{ transform: "scale(1.15, 0.55)" }, { offset: 0.4, transform: "scale(0.88, 1.2)" }, { offset: 0.7, transform: "scale(1.06, 0.94)" }, { transform: "none" }], { duration: 500 }],
  "/nos": [[{ transform: "none" }, { offset: 0.2, transform: "scale(1.28)" }, { offset: 0.4, transform: "scale(0.94)" }, { offset: 0.62, transform: "scale(1.18)" }, { transform: "none" }], { duration: 550 }],
};

/** The link of an area is pressed: its icon answers at once, and holds nothing. */
export function pressArea(e: React.MouseEvent<HTMLElement>, href: AreaHref, active: boolean) {
  const area = sceneOf(href);
  if (!SCENES || !area || active || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  put(href);
  if (still()) return;
  const [icon, sun] = [e.currentTarget.querySelector("svg"), e.currentTarget.querySelector("[data-sun]")];
  const [frames, { duration, easing = "ease-out" }] = WAYS[area];
  icon?.animate(frames.map((frame) => ({ ...frame, easing })), { duration: duration });
  if (area === "/lar" && icon) icon.style.transformOrigin = "50% 100%";
  sun?.animate({ opacity: [0, 1] }, { duration: 100 });
  sun?.animate({ transform: ["scaleX(0)", "none"] }, { duration: 320, easing: "cubic-bezier(0.2, 1.6, 0.4, 1)" });
}
