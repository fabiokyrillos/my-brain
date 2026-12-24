// What is kept of the photos of WhatsApp, on invented data. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { FILE_LOST, MAX_FILE_BYTES, ONLY_FILES } from "./files.ts";
import { type Came, KEPT_MEANWHILE, MAX_PHOTO_BYTES, PHOTO_LINE, WHICH_PLACE, oneMore, oneMoreFile, pairPhoto, photosFor, photosForRecord, pictureKind, runOf, upTo, whatCame, whereTo, withPhotos } from "./waiting.ts";

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));
const WEBP = [...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")];
const ftyp = (name: string) => [0, 0, 0, 0x18, ...ascii(`ftyp${name}`)];
/** Pictures of the kinds that are not opened, by how each begins. */
const OTHERS = {
  ...Object.fromEntries(["heic", "heix", "hevc", "mif1", "msf1", "avif", "avis"].map((name) => [name, ftyp(name)])),
  "GIF 87": ascii("GIF87a"),
  "GIF 89": ascii("GIF89a"),
  "TIFF, one way": [...ascii("II*"), 0],
  "TIFF, the other": [...ascii("MM"), 0, ...ascii("*")],
  BMP: [...ascii("BM"), 0x36, 0x10, 0x0e, 0, 0, 0, 0, 0],
};
const file = (head: number[], size = 100) => Uint8Array.from({ length: size }, (_, i) => head[i] ?? 0);

test("a file is known by its bytes", () => {
  assert.equal(pictureKind(file(JPEG)), "jpeg");
  assert.equal(pictureKind(file(PNG)), "png");
  assert.equal(pictureKind(file(WEBP)), "webp");
  for (const [kind, head] of Object.entries(OTHERS)) assert.equal(pictureKind(file(head)), "other", kind);
  // A PDF, two videos, a sound, a folder, two texts that begin as a picture may, and nothing.
  for (const none of [ascii("%PDF-1.7"), ftyp("isom"), ftyp("qt  "), [...ascii("RIFF"), 0, 0, 0, 0, ...ascii("AVI ")], ascii("PK\x03\x04"), ascii("BMW e outros carros"), ascii("II* lugar"), []]) assert.equal(pictureKind(file(none)), null);
  assert.equal(pictureKind(new Uint8Array()), null);
});

/** What WhatsApp may say of a file that is a picture: the truth, another type, another name, nothing. */
const SAID = [{ name: "teste.jpg", type: "image/jpeg" }, { name: "teste.pdf", type: "application/pdf" }, { name: "teste", type: "application/octet-stream" }, { name: null, type: null }];
const refused = (bytes: Uint8Array, sent: Parameters<typeof whatCame>[1]) => {
  const came = whatCame(bytes, sent);
  return "refused" in came ? came.refused : null;
};
const NOT_OPENED = "Não consigo abrir esse tipo de imagem. Mande como foto, não como arquivo.";
const NOT_A_PHOTO = "Não consegui guardar essa foto. Mande como foto, não como arquivo.";
const NOT_WHOLE = "Essa foto não chegou inteira. Pode mandar de novo?";

test("a picture sent as a file and as a photo are the same from the door on, whatever the message says, and go to the same place", () => {
  const became = [true, false].flatMap((visit) => [null, "r"].flatMap((record) => [true, false].map((unread) => ({ visit, record, unread }))));
  const goes = (came: Came, b: (typeof became)[number]) => ("is" in came ? whereTo({ is: came.is, ...b }) : null);
  for (const [type, head] of [["image/jpeg", JPEG], ["image/png", PNG], ["image/webp", WEBP]] as const) {
    const photo = whatCame(file(head), null);
    assert.deepEqual(photo, { is: "photo", type });
    for (const sent of SAID) {
      const came = whatCame(file(head), sent);
      assert.deepEqual(came, photo);
      for (const b of became) assert.deepEqual(goes(came, b), goes(photo, b));
    }
  }
  // Its own data may hold the letters of a PDF.
  assert.deepEqual(whatCame(file([...JPEG, ...ascii("%PDF-1.7")]), SAID[1]), { is: "photo", type: "image/jpeg" });
});
test("a photo is kept up to 5 MB, and a picture sent as a file up to what a file of a record may weigh", () => {
  for (const head of [JPEG, PNG, WEBP]) {
    assert.equal(refused(file(head, MAX_PHOTO_BYTES), null), null);
    assert.equal(refused(file(head, MAX_FILE_BYTES), SAID[0]), null);
  }
  assert.equal(refused(file(JPEG, MAX_PHOTO_BYTES + 1), null), "Essa foto é grande demais para eu guardar (o limite é 5 MB).");
  assert.equal(refused(file(JPEG, MAX_FILE_BYTES + 1), SAID[0]), "teste.jpg tem 10,1 MB e não foi enviado. O limite é 10 MB.");
  assert.equal(refused(file(JPEG, MAX_FILE_BYTES + 1), SAID[3]), "O arquivo tem 10,1 MB e não foi enviado. O limite é 10 MB.");
});
test("what is not kept is said: a picture of another kind, no picture where one was expected, one that did not come, any other file", () => {
  for (const [kind, head] of Object.entries(OTHERS)) for (const sent of [null, ...SAID]) assert.equal(refused(file(head), sent), NOT_OPENED, kind);
  for (const sent of [null, SAID[0]]) {
    assert.equal(refused(file(ascii("um texto")), sent), NOT_A_PHOTO);
    assert.equal(refused(new Uint8Array(), sent), NOT_WHOLE);
  }
  assert.equal(refused(file(ascii("um texto")), SAID[1]), ONLY_FILES);
  assert.equal(refused(new Uint8Array(), SAID[1]), FILE_LOST);
  for (const sent of [SAID[2], SAID[3]]) for (const bytes of [file(ascii("um texto")), new Uint8Array()]) assert.equal(refused(bytes, sent), ONLY_FILES);
});
test("a PDF is one whatever the message says, but not when it was sent as a photo", () => {
  const pdf = file(ascii("%PDF-1.7"));
  assert.deepEqual(SAID.map((sent) => whatCame(pdf, sent)), ["teste.jpg", "teste.pdf", "teste", "arquivo.pdf"].map((name) => ({ is: "pdf", name })));
  assert.equal(refused(pdf, null), NOT_A_PHOTO);
});
test("how many, in words", () => {
  assert.equal(withPhotos(1), "com 1 foto");
  assert.equal(withPhotos(5), "com 5 fotos");
  assert.equal(oneMore("Lugar Teste", 3), "Mais uma foto na visita ao Lugar Teste (3).");
  assert.equal(oneMoreFile("Papel de teste", 2), "Mais uma foto no registro “Papel de teste” (2).");
});

test("where a file goes: the first that applies, for a photo and for a PDF", () => {
  // The caption told a visit: a photo is of it, whatever else was saved; a PDF never is.
  assert.deepEqual(whereTo({ is: "photo", visit: true, record: null }), { to: "visit" });
  assert.deepEqual(whereTo({ is: "photo", visit: true, record: "r" }), { to: "visit" });
  assert.deepEqual(whereTo({ is: "pdf", visit: true, record: null }), { to: "own" });
  // It was saved as a record.
  assert.deepEqual(whereTo({ is: "photo", visit: false, record: "r" }), { to: "record", id: "r" });
  assert.deepEqual(whereTo({ is: "pdf", visit: false, record: "r" }), { to: "record", id: "r" });
  assert.deepEqual(whereTo({ is: "pdf", visit: true, record: "r" }), { to: "record", id: "r" });
  // It became something else, or there was none.
  assert.deepEqual(whereTo({ is: "photo", visit: false, record: null }), { to: "waits" });
  assert.deepEqual(whereTo({ is: "pdf", visit: false, record: null }), { to: "own" });
  // The model did not answer: the caption is kept as a note, which may be of a visit.
  assert.deepEqual(whereTo({ is: "photo", visit: false, record: "r", unread: true }), { to: "waits" });
  assert.deepEqual(whereTo({ is: "pdf", visit: false, record: "r", unread: true }), { to: "record", id: "r" });
});
test("what is said of a photo that waits", () => {
  assert.equal(WHICH_PLACE, "Guardei a foto. De qual lugar ela é? Ou diga o que ela é, que eu guardo em Registros. Ela fica esperando até amanhã.");
  assert.equal(KEPT_MEANWHILE, "Guardei a foto: ela vai junto quando eu registrar. Ela fica esperando até amanhã.");
});

const now = 1e12;
/** Photos that came so many minutes ago, each named after them. */
const came = (...minutes: number[]) => minutes.map((m) => ({ name: `m${m}`, at: now - m * 60_000 }));
const visit = (id: string, minutes: number) => ({ id, at: now - minutes * 60_000 });
const [photo] = came(0);

test("a visit told in a caption takes that photo and those of the last ten minutes", () => {
  assert.deepEqual(photosFor(came(30, 11, 9, 0), "m30", now).map((w) => w.name), ["m30", "m9", "m0"]);
});
test("a visit told in words takes every photo that is waiting", () => {
  assert.equal(photosFor(came(1400, 30, 9, 0), null, now).length, 4);
});
test("a record told in words takes what is waiting only when the person says so", () => {
  const take = (said: boolean) => photosForRecord(came(1400, 30, 0), { own: null, said, captioned: new Set(["m30"]), now }).length;
  assert.equal(take(true), 3);
  assert.equal(take(false), 0);
});
test("a record stated in a caption takes its photo and the run, but not a photo with a caption of its own", () => {
  const take = (said: boolean) => photosForRecord(came(30, 9, 5, 0), { own: "m0", said, captioned: new Set(["m0", "m5"]), now }).map((w) => w.name);
  assert.deepEqual(take(true), ["m9", "m0"]);
  assert.deepEqual(take(false), ["m9", "m0"]);
});
test("a photo sent alone joins the record that the caption of its run stated, or the visit, whichever is the latest", () => {
  const pair = (visits: { id: string; at: number }[], records: { id: string; at: number }[]) => pairPhoto({ photo, visits, records, waiting: [photo], again: false });
  assert.deepEqual(pair([], [visit("r", 3)]), { do: "join", record: "r" });
  assert.deepEqual(pair([visit("v", 5)], [visit("r", 3)]), { do: "join", record: "r" });
  assert.deepEqual(pair([visit("v", 2)], [visit("r", 3)]), { do: "join", visit: "v" });
  assert.deepEqual(pair([], [visit("r", 10)]), { do: "ask", run: "m0" });
});
test("a photo joins the latest visit of the last ten minutes, and one recorded just after it came", () => {
  const pair = (...visits: { id: string; at: number }[]) => pairPhoto({ photo, visits, waiting: [photo], again: true });
  assert.deepEqual(pair(visit("a", 9), visit("b", 2), visit("c", 5)), { do: "join", visit: "b" });
  assert.deepEqual(pair(visit("a", -0.1)), { do: "join", visit: "a" });
  assert.deepEqual(pair(visit("a", 10)), { do: "wait" });
});
test("without a visit it waits while there is another look to come, and then asks", () => {
  assert.deepEqual(pairPhoto({ photo, visits: [], waiting: [photo], again: true }), { do: "wait" });
  assert.deepEqual(pairPhoto({ photo, visits: [visit("a", 11)], waiting: [photo], again: false }), { do: "ask", run: "m0" });
});
test("the photos of a run ask one question, and a photo sent much later another", () => {
  const waiting = came(100, 14, 6, 0);
  for (const p of waiting.slice(1)) assert.equal(runOf(p, waiting), "m14");
  assert.equal(runOf(waiting[0], waiting), "m100");
  // At the very same time, all of them still agree.
  const same = ["b", "c", "a"].map((name) => ({ name, at: now }));
  assert.deepEqual(same.map((p) => runOf(p, same)), ["a", "a", "a"]);
});
test("the message being answered is the last one read, though photos sent alone came after it", () => {
  const said = (id: string, content: string, role = "user") => ({ role, content, external_id: id });
  const before = [said("p1", PHOTO_LINE), { role: "assistant", content: "Oi!", external_id: null }];
  const own = said("own", "Fomos lá");
  const words = said("t1", "E também aqui");
  assert.deepEqual(upTo([said("ask", "De qual lugar?", "assistant"), words, said("p2", PHOTO_LINE), own, ...before], "own"), [words, own, ...before]);
  assert.deepEqual(upTo([said("p2", PHOTO_LINE), ...before], "own").length, 3);
});
