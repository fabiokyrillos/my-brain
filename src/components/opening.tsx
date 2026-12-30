"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SCENES } from "@/lib/scenes";

/**
 * Before anything is drawn: whether the app was open already in this window, which has no opening then. And when the page
 * is there before the opening ends, the yellow closes at once, in half its time.
 */
const FIRST = `(()=>{const d=document,h=d.documentElement;try{if(sessionStorage.getItem("aberto"))h.dataset.launched="";sessionStorage.setItem("aberto","1")}catch{}
if("launched"in h.dataset||!matchMedia("(display-mode: standalone)").matches)return;
const o=new MutationObserver(()=>{if(!d.querySelector("#conteudo:not(:has(> [role=status] > [data-waiting]))"))return;o.disconnect();const a=d.querySelector("[data-launch]")?.getAnimations()[0],t=a?.effect.getComputedTiming().delay;if(a&&a.currentTime<t){a.currentTime=t;a.playbackRate=2}});
o.observe(d,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),2e3)})()`;

/**
 * The opening of the app: a yellow ground, the circle of its mark and the check, and the yellow closes to show the page,
 * which has been loading under it from the first moment. It is in the first HTML and moves by CSS alone (`data-launch` in
 * globals.css): only from the Home Screen, only when the app was closed, and never on "Entrar".
 */
export function Opening() {
  const path = usePathname();
  const [on, setOn] = useState(path !== "/login");
  useEffect(() => {
    const over = setTimeout(() => setOn(false), 1200);
    return () => clearTimeout(over);
  }, []);
  if (!SCENES) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: FIRST }} />
      {on ? (
        <div data-launch aria-hidden>
          <svg viewBox="0 0 24 24" width="150" height="150">
            <circle cx="12" cy="12" r="12" className="fill-night" />
          </svg>
          <svg viewBox="0 0 24 24" width="150" height="150" fill="none" className="stroke-sun">
            <path d="M6.6 12.6l3.6 3.6 7.2-7.8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      ) : null}
    </>
  );
}
