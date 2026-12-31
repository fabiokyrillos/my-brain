"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SCENES } from "@/lib/scenes";

const NAME = [..."My Brain"];
/** When the yellow begins to close by itself, and when nothing of the opening is left: the same as in globals.css. */
const CLOSES = 1750;
const OVER = 2600;

/**
 * Before anything is drawn: whether the app was open already in this window, which has no opening then. A press while it
 * is there only closes it, wherever it is: the click that comes of it reaches nothing. And a name whose font has not come
 * when its first letter does is written in that of the phone, to the end.
 * It is over when its motion is: WebKit goes on saying that it is visible for a while after it closed.
 */
const FIRST = `(()=>{const d=document,h=d.documentElement;try{if(sessionStorage.getItem("aberto"))h.dataset.launched="";sessionStorage.setItem("aberto","1")}catch{}
if("launched"in h.dataset||!matchMedia("(display-mode: standalone) and (prefers-reduced-motion: no-preference)").matches)return;
let own=false;const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
const off=[["pointerdown",e=>{const a=d.querySelector("[data-launch]")?.getAnimations()[0];own=Boolean(a)&&a.playState!="finished";if(!own){for(const[n,f]of off)removeEventListener(n,f,true);return}
stop(e);if(!(a.currentTime>=${CLOSES}))h.dataset.skipped=""}],["click",e=>{if(own)stop(e);own=false}],
["animationstart",e=>{if(e.animationName=="opening-letter"&&!("named"in h.dataset))h.dataset.named=d.fonts.check("800 30px "+getComputedStyle(h).getPropertyValue("--font-bricolage").split(",")[0])?"":"plain"}]];
for(const[n,f]of off)addEventListener(n,f,true)})()`;

/**
 * The opening of the app: on a yellow ground the circle of its mark turns as it comes, its check is drawn, a ring goes out
 * and its name is written, and the yellow closes to show the page, which has been loading under it from the first moment.
 * It takes its time whatever the page does, and a press skips it. It is in the first HTML and moves by CSS alone
 * (`data-launch` in globals.css): only from the Home Screen, only when the app was closed, and never on "Entrar".
 */
export function Opening() {
  const path = usePathname();
  const [on, setOn] = useState(path !== "/login");
  useEffect(() => {
    const over = setTimeout(() => setOn(false), OVER);
    return () => clearTimeout(over);
  }, []);
  if (!SCENES) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: FIRST }} />
      {on ? (
        <div data-launch aria-hidden>
          <div>
            <i />
            <b>
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="12" className="fill-night" />
              </svg>
              <svg viewBox="0 0 24 24" fill="none" className="stroke-sun">
                <path d="M6.6 12.6l3.6 3.6 7.2-7.8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </b>
          </div>
          <p>
            {NAME.map((letter, i) => (
              <span key={i} style={{ animationDelay: `${720 + 35 * i}ms` }}>
                {letter}
              </span>
            ))}
          </p>
        </div>
      ) : null}
    </>
  );
}
