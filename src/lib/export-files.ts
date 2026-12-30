import { CSV_START, EXPORT, csvLine, textCell } from "./export.ts";
import { fullDay } from "./expiries.ts";
import { counted } from "./text.ts";
import { localParts } from "./time.ts";
import { type ZipFile, zip } from "./zip.ts";

// "Anexos e fotos" of "Exportar meus dados": which files the rows that a member reads name, and the ZIP made of them as
// it is sent, with each file as it is stored. Nothing of it is logged. Tested in export-files.test.ts.

/** The address of the file, under the page. */
export const EXPORT_FILES = `${EXPORT}/anexos`;
/** The page after a file that could not be made. */
export const FILES_FAILED = `${EXPORT}?falhou=anexos`;

/** By the day of the member's zone. */
export const filesName = (now: Date, timeZone: string) => `my-brain-arquivos-${localParts(now, timeZone).date}.zip`;

type Path = string | null;
/** The rows that name files, as they are read. The bucket is that of the row, but for the cover of a city and the photo of a trip, whose rows have none. */
export type Named = {
  attachments: { entry_id: string; bucket: string; storage_path: string; thumb_path: Path; file_name: string | null }[];
  visit_photos: { visit_id: string; bucket: string; path: string; thumb_path: Path }[];
  tip_photos: { tip_id: string; bucket: string | null; path: Path; thumb_path: Path; tip: { title: string } | null }[];
  cities: { id: string; name: string; cover_path: Path; cover_thumb_path: Path }[];
  trips: { id: string; title: string; cover_path: Path; cover_thumb_path: Path; trip_photos: { bucket: string; path: string; thumb_path: string }[] }[];
};
const COVERS = "city-tip-photos";

/** `of` and `id`: the record, the visit, the tip, the city or the trip that it is of. */
export type Stored = { bucket: string; path: string; of: "registro" | "visita" | "dica" | "cidade" | "viagem"; id: string; name: string | null };

/** Every file that the rows name, each once: the file itself, then its small copy. */
export function filesOf({ attachments, visit_photos, tip_photos, cities, trips }: Named): Stored[] {
  const files = new Map<string, Stored>();
  const add = (bucket: string | null, paths: Path[], about: Pick<Stored, "of" | "id" | "name">) => {
    for (const path of paths) if (bucket && path && !files.has(`${bucket}/${path}`)) files.set(`${bucket}/${path}`, { bucket, path, ...about });
  };
  for (const a of attachments) add(a.bucket, [a.storage_path, a.thumb_path], { of: "registro", id: a.entry_id, name: a.file_name });
  for (const p of visit_photos) add(p.bucket, [p.path, p.thumb_path], { of: "visita", id: p.visit_id, name: null });
  for (const p of tip_photos) add(p.bucket, [p.path, p.thumb_path], { of: "dica", id: p.tip_id, name: p.tip?.title ?? null });
  for (const c of cities) add(COVERS, [c.cover_path, c.cover_thumb_path], { of: "cidade", id: c.id, name: c.name });
  for (const t of trips) {
    const about = { of: "viagem", id: t.id, name: t.title } as const;
    add(COVERS, [t.cover_path, t.cover_thumb_path], about);
    for (const p of t.trip_photos) add(p.bucket, [p.path, p.thumb_path], about);
  }
  return [...files.values()];
}

/** Where a file is in the ZIP: as in Storage. */
export const entryOf = ({ bucket, path }: Stored) => `${bucket}/${path}`;

export const LIST_HEAD = CSV_START + csvLine(["pasta", "caminho", "de", "id", "nome", "situação"]);
export const listLine = (f: Stored, came: boolean) => csvLine([f.bucket, f.path, f.of, f.id, f.name ?? "", came ? "ok" : "não encontrado"].map(textCell));

/** What each folder holds. One that is not here is of a bucket made later. */
const FOLDERS: Record<string, string> = {
  "entry-files": "os anexos dos registros",
  "place-photos": "as fotos das visitas",
  "experience-photos": "as fotos das visitas que vieram do app antigo",
  "city-tip-photos": "as fotos das dicas, as capas das cidades, e as capas e os álbuns das viagens",
  "tip-photos": "as fotos das dicas que vieram do app antigo",
};

type Who = { name: string; now: Date; timeZone: string };

/** "LEIA-ME.txt". `folders`: the ones that are in the ZIP. */
export function filesReadMe({ name, now, timeZone }: Who, { folders, asked, came }: { folders: string[]; asked: number; came: number }) {
  const { date, time } = localParts(now, timeZone);
  const lines = [
    "My Brain: uma cópia dos seus anexos e fotos",
    "",
    `Feita em ${fullDay(date)}, às ${time} (${timeZone}).`,
    `É a cópia de ${name}: tem os arquivos do que é da casa e do que é só seu.`,
    "",
    "O que tem aqui",
    "",
    "LEIA-ME.txt: este texto.",
    "arquivos.csv: a lista dos arquivos, um em cada linha: a pasta, o caminho, de que ele é (registro, visita, dica, cidade ou viagem), o código e o nome disso, e se ele veio.",
    ...folders.map((folder) => `${folder}/: ${FOLDERS[folder] ?? "outros arquivos do My Brain"}.`),
    "",
    "As pastas têm o nome do lugar onde o My Brain guarda cada arquivo, e dentro delas o caminho é o mesmo de lá. Os arquivos estão como estão guardados. Uma foto pode ter ao lado a sua cópia pequena: para guardar tudo de volta são precisas as duas.",
    "",
    `Pedidos: ${counted(asked, "arquivo", "arquivos")}.`,
    `Vieram: ${counted(came, "arquivo", "arquivos")}.`,
    ...(came < asked ? [`Não encontrados: ${counted(asked - came, "arquivo", "arquivos")}, marcados em arquivos.csv.`] : []),
    "",
    "O que não tem",
    "",
    "O que é só da outra pessoa da casa.",
    "As fotos do WhatsApp que ainda esperam a visita ou o registro delas.",
    "Os seus dados: ficam no outro arquivo, o de Baixar agora.",
    "",
    "Este arquivo tem dados pessoais: guarde em lugar seguro.",
  ];
  return CSV_START + lines.map((line) => `${line}\r\n`).join("");
}

/** How many files are read, and so held in memory, at a time. */
const AT_A_TIME = 6;

/**
 * The ZIP, made as it is sent. `read` gives the bytes of a file, whole, or null when Storage does not have it; whatever else
 * goes wrong it throws, and that ends the ZIP before its list, so that what was saved does not open.
 */
export function filesZip(files: Stored[], read: (file: Stored) => Promise<Uint8Array | null>, who: Who) {
  const { date, time } = localParts(who.now, who.timeZone);
  return zip(entries(files, read, who), date, time);
}

async function* entries(files: Stored[], read: (file: Stored) => Promise<Uint8Array | null>, who: Who): AsyncGenerator<ZipFile> {
  const list = [LIST_HEAD];
  const folders = new Set<string>();
  let came = 0;
  const underWay: Promise<Uint8Array | null>[] = [];
  for (let i = 0; i < files.length; i++) {
    while (underWay.length < AT_A_TIME && i + underWay.length < files.length) {
      const next = read(files[i + underWay.length]);
      next.catch(() => {}); // it is told when its turn comes
      underWay.push(next);
    }
    const bytes = await underWay.shift()!;
    list.push(listLine(files[i], bytes !== null));
    if (!bytes) continue;
    came++;
    folders.add(files[i].bucket);
    yield { name: entryOf(files[i]), bytes };
  }
  yield { name: "arquivos.csv", text: list };
  yield { name: "LEIA-ME.txt", text: [filesReadMe(who, { folders: [...folders], asked: files.length, came })] };
}
