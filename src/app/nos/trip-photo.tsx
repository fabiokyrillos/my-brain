"use client";

import { useRef, useState, useTransition } from "react";
import type { Owner } from "@/lib/covers";
import { Row, Rows } from "@/components/block";
import { OFFLINE, useSay } from "@/components/done-line";
import { Icon, Spinner } from "@/components/icons";
import { Notice } from "@/components/notice";
import { Picture } from "@/components/picture";
import { useSaved } from "@/components/saved";
import { Opener, useSheet } from "@/components/sheet";
import type { StandIn } from "@/components/stand";
import { CoverSheet, TakeAway } from "./choose-cover";
import { coverDone, sendPhoto } from "./cover-changes";

/** `src`: the photo that the trip shows now, small; `own`: it is of the trip itself; `city`: where it begins, `has`: with a photo. */
export type TripPhotoNow = { trip: string; src: string | null; own: boolean; stand: StandIn; city: { id: string; name: string; has: boolean; stand: StandIn } | null };

/** "Foto da viagem", in the "⋯" of the trip; and, while it shows none, "Escolher foto" where it is put (`here`). */
export const TripPhoto = ({ here = false, now }: { here?: boolean; now: TripPhotoNow }) => (
  <Opener menu fields {...(here ? { look: "tonal" as const, label: "Escolher foto" } : { phone: true, dock: "more" as const, label: "Foto da viagem" })} title="Foto da viagem">
    <Ways {...now} />
  </Opener>
);

const about = ({ src, own, city }: TripPhotoNow) =>
  own ? "Agora é uma foto desta viagem." : src && city ? `Agora é a foto de ${city.name}, a primeira cidade.` : city ? `Esta viagem e ${city.name}, a primeira cidade, ainda não têm foto.` : "Esta viagem ainda não tem foto.";

function Ways(now: TripPhotoNow) {
  const { trip, src, own, stand, city } = now;
  const [page, sheet] = [useSay(), useSaved()];
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const ofCity = useSheet();
  const owner: Owner = { of: "trip", id: trip };
  const send = (photo: File) => {
    setProblem(null);
    start(async () => {
      const answer = await sendPhoto(owner, photo).catch(() => OFFLINE);
      if (typeof answer === "string") return setProblem(answer);
      (sheet ?? page)(coverDone("Foto da viagem salva.", owner, answer));
    });
  };
  const label = city ? `${city.has ? "Trocar" : "Escolher"} a foto de ${city.name}` : "";
  return (
    <>
      <Picture src={src} stand={stand} className="aspect-video max-h-40 w-full rounded-card desk:max-h-56" />
      <p className="wrap-anywhere">{about(now)}</p>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = "";
          if (chosen) send(chosen);
        }}
      />
      <Rows label="Foto da viagem">
        <Row lead={busy ? <Spinner /> : <Icon name="photo" size={22} />} title={busy ? "Enviando a foto…" : "Enviar uma foto nossa"} meta="Só desta viagem" onPress={() => busy || file.current?.click()} />
        {city ? <Row lead={<Icon name="city" size={22} />} title={label} meta="Vale para as viagens que começam lá" dialog onPress={(e) => busy || ofCity.show(e.currentTarget)} /> : null}
      </Rows>
      {problem ? (
        <Notice kind="warning" role="alert">
          {problem}
        </Notice>
      ) : null}
      {own ? <TakeAway owner={owner} label="Tirar a foto da viagem" said="Foto da viagem tirada." /> : null}
      {city && ofCity.open ? <CoverSheet title={label} city={city.id} has={city.has} stand={city.stand} closed={ofCity.closed} opener={ofCity.opener} /> : null}
    </>
  );
}
