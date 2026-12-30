// "Anexos e fotos" of "Exportar meus dados": which files the rows name, their list and the ZIP. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Named, type Stored, entryOf, filesName, filesOf, filesReadMe, filesZip, listLine } from "./export-files.ts";

const none: Named = { attachments: [], visit_photos: [], tip_photos: [], cities: [], trips: [] };
const file = (over: Partial<Stored>): Stored => ({ bucket: "b", path: "p.jpg", of: "visita", id: "1", name: null, ...over });

test("each table names its files, and the small copies", () => {
  const files = filesOf({
    attachments: [
      { entry_id: "e1", bucket: "entry-files", storage_path: "e1/a", thumb_path: null, file_name: "nota.pdf" },
      { entry_id: "e2", bucket: "entry-files", storage_path: "e2/b", thumb_path: "e2/b-320", file_name: null },
    ],
    visit_photos: [{ visit_id: "v1", bucket: "experience-photos", path: "x/1.jpg", thumb_path: null }],
    tip_photos: [{ tip_id: "t1", bucket: "tip-photos", path: "y/1.jpg", thumb_path: "y/1-320.jpg", tip: { title: "Uma dica" } }],
    cities: [{ id: "c1", name: "Uma cidade", cover_path: "covers/c1/1.jpg", cover_thumb_path: "covers/c1/1-480.jpg" }],
    trips: [
      { id: "g1", title: "Uma viagem", cover_path: "covers/viagens/g1/1.jpg", cover_thumb_path: "covers/viagens/g1/1-480.jpg", trip_photos: [] },
      { id: "g2", title: "Com álbum", cover_path: null, cover_thumb_path: null, trip_photos: [{ bucket: "city-tip-photos", path: "viagens/g2/1.jpg", thumb_path: "viagens/g2/1-320.jpg" }] },
    ],
  });
  assert.deepEqual(files.map((f) => [entryOf(f), f.of, f.id, f.name]), [
    ["entry-files/e1/a", "registro", "e1", "nota.pdf"],
    ["entry-files/e2/b", "registro", "e2", null],
    ["entry-files/e2/b-320", "registro", "e2", null],
    ["experience-photos/x/1.jpg", "visita", "v1", null],
    ["tip-photos/y/1.jpg", "dica", "t1", "Uma dica"],
    ["tip-photos/y/1-320.jpg", "dica", "t1", "Uma dica"],
    ["city-tip-photos/covers/c1/1.jpg", "cidade", "c1", "Uma cidade"],
    ["city-tip-photos/covers/c1/1-480.jpg", "cidade", "c1", "Uma cidade"],
    ["city-tip-photos/covers/viagens/g1/1.jpg", "viagem", "g1", "Uma viagem"],
    ["city-tip-photos/covers/viagens/g1/1-480.jpg", "viagem", "g1", "Uma viagem"],
    ["city-tip-photos/viagens/g2/1.jpg", "viagem", "g2", "Com álbum"],
    ["city-tip-photos/viagens/g2/1-320.jpg", "viagem", "g2", "Com álbum"],
  ]);
});

test("a file that two rows name goes once; the same path in two buckets is two files; a row with no path names none", () => {
  const files = filesOf({
    ...none,
    visit_photos: [
      { visit_id: "v1", bucket: "place-photos", path: "1.jpg", thumb_path: "1-320.jpg" },
      { visit_id: "v2", bucket: "place-photos", path: "1.jpg", thumb_path: null },
      { visit_id: "v3", bucket: "experience-photos", path: "1.jpg", thumb_path: null },
    ],
    tip_photos: [{ tip_id: "t1", bucket: null, path: null, thumb_path: null, tip: null }],
    cities: [{ id: "c1", name: "Sem capa", cover_path: null, cover_thumb_path: null }],
  });
  assert.deepEqual(files.map((f) => [entryOf(f), f.id]), [["place-photos/1.jpg", "v1"], ["place-photos/1-320.jpg", "v1"], ["experience-photos/1.jpg", "v3"]]);
  assert.deepEqual(filesOf(none), []);
});

test("a line of the list is a line of a sheet", () => {
  assert.equal(listLine(file({ bucket: "entry-files", path: "e/1", of: "registro", name: 'a; "b".pdf' }), true), 'entry-files;e/1;registro;1;"a; ""b"".pdf";ok\r\n');
  assert.equal(listLine(file({ path: "=1+1.jpg" }), false), "b;'=1+1.jpg;visita;1;;não encontrado\r\n");
});

test("the name of the file is by the day of the member's zone", () => {
  const now = new Date("2031-05-18T01:30:00Z");
  assert.equal(filesName(now, "America/Recife"), "my-brain-arquivos-2031-05-17.zip");
  assert.equal(filesName(now, "Europe/Lisbon"), "my-brain-arquivos-2031-05-18.zip");
});

const who = { name: "Alguém", now: new Date("2031-05-18T01:30:00Z"), timeZone: "America/Recife" };

test("the text says how many were asked for, how many came and how many were not found", () => {
  const all = filesReadMe(who, { folders: ["entry-files", "nova"], asked: 2, came: 2 });
  assert.match(all, /\(registro, visita, dica, cidade ou viagem\)/);
  assert.match(filesReadMe(who, { folders: ["city-tip-photos"], asked: 1, came: 1 }), /city-tip-photos\/: as fotos das dicas, as capas das cidades, e as capas e os álbuns das viagens\.\r\n/);
  assert.match(all, /Feita em .*17.* às 22:30 \(America\/Recife\)\.\r\n/);
  assert.match(all, /entry-files\/: os anexos dos registros\.\r\nnova\/: outros arquivos do My Brain\.\r\n/);
  assert.match(all, /Pedidos: 2 arquivos\.\r\nVieram: 2 arquivos\.\r\n\r\n/);
  assert.match(filesReadMe(who, { folders: [], asked: 2, came: 1 }), /Vieram: 1 arquivo\.\r\nNão encontrados: 1 arquivo, marcados em arquivos\.csv\.\r\n/);
});

test("the files are read a few at a time and written in order; one not found is passed over; a failure ends it all", async () => {
  const files = Array.from({ length: 20 }, (_, i) => file({ path: `${i}` }));
  let [now, most] = [0, 0];
  const read = async (f: Stored) => {
    most = Math.max(most, ++now);
    await new Promise((resolve) => setTimeout(resolve, (Number(f.path) * 7) % 5));
    now--;
    return f.path === "3" ? null : Buffer.from(`<${f.path}>`);
  };
  const text = Buffer.concat(await Array.fromAsync(filesZip(files, read, who))).toString("latin1");
  assert.deepEqual([...text.matchAll(/<(\d+)>/g)].map((m) => Number(m[1])), files.map((_, i) => i).filter((i) => i !== 3));
  assert.ok(most > 1 && most <= 6, `${most} at a time`);

  let bytes = 0;
  await assert.rejects(async () => {
    for await (const piece of filesZip(files, async (f) => (f.path === "9" ? Promise.reject(new Error("down")) : read(f)), who)) bytes += piece.length;
  }, /down/);
  assert.ok(bytes > 0);
});
