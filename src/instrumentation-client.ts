import { heads } from "@/components/pressed-area";
import { leaves } from "@/components/scene";

/** Next calls it when the app begins to go to another address, at the press (`node_modules/next/dist/docs`, instrumentation-client). */
export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  heads(url, type);
  leaves(url, type);
}
