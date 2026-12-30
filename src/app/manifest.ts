import type { MetadataRoute } from "next";
import { SCENES } from "@/lib/scenes";

/** What a phone needs to keep the app on its home screen. There is no service worker: without a network it does not open. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Brain",
    short_name: "My Brain",
    description: "O segundo cérebro da casa.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: SCENES ? "#ffc933" : "#fbf7ef",
    theme_color: "#fbf7ef",
    icons: ["192", "512"].flatMap((id) =>
      (["any", "maskable"] as const).map((purpose) => ({ src: `/icon/${id}`, sizes: `${id}x${id}`, type: "image/png", purpose })),
    ),
  };
}
