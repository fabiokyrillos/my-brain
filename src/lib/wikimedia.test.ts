// The two answers of "Buscar na Wikipédia" and the licences, on invented answers. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { candidateOf, licenceOf, pageOf, photoAt, plainText, sourceOf } from "./wikimedia.ts";

const found = (...pages: object[]) => ({ query: { pages } });

test("the page with the city's own name comes before the first one found", () => {
  const club = { index: 1, title: "Clube Exemplo", pageimage: "Escudo.png" };
  const city = { index: 2, title: "Exemplópolis", pageimage: "Praça.jpg", langlinks: [{ lang: "en", title: "Exampletown" }] };
  assert.deepEqual(pageOf(found(club, city), "exemplopolis"), { title: "Exemplópolis", file: "Praça.jpg", english: "Exampletown" });
  assert.deepEqual(pageOf(found(city, club), "Outro nome"), { title: "Clube Exemplo", file: "Escudo.png", english: null });
});

test("no page, a missing page and an answer of another shape give nothing", () => {
  for (const answer of [found(), found({ title: "Exemplópolis", missing: true }), null, "texto", { query: { pages: "x" } }]) assert.equal(pageOf(answer, "Exemplópolis"), null);
  assert.equal(pageOf(found({ title: "Exemplópolis" }), "Exemplópolis")?.file, null);
});

test("only licences that allow reuse", () => {
  for (const ok of ["CC0", "CC0 1.0", "CC BY 2.0", "CC BY-SA 4.0", "CC BY-SA 3.0 de", "CC BY-SA 4.0-3.0-2.5", "cc by 3.0 br"]) assert.equal(licenceOf(ok), ok);
  assert.equal(licenceOf("Public domain"), "domínio público");
  for (const no of ["CC BY-NC 2.0", "CC BY-ND 4.0", "CC BY-NC-SA 3.0", "GFDL", "Fair use", "All rights reserved", "CC BY", "", null, undefined, 4]) assert.equal(licenceOf(no), null);
});

test("the author in words, without the markup or what it hides", () => {
  assert.equal(plainText('<bdi><a href="//commons.wikimedia.org/wiki/User:X" title="x">Ana &amp; Jo&#227;o</a></bdi>'), "Ana & João");
  assert.equal(plainText('Ana<span style="display: none;">Ana</span>\n <b>Exemplo</b>, 2020'), "Ana Exemplo, 2020");
  assert.equal(plainText("<script>alert(1)</script>Ana"), "Ana");
});

const file = (over: object = {}, about: object = {}) =>
  found({
    title: "File:Praça.jpg",
    imageinfo: [
      {
        mime: "image/jpeg",
        width: 4000,
        url: "https://upload.wikimedia.org/wikipedia/commons/4/41/Pra%C3%A7a_%281%29.jpg?utm_source=x",
        thumburl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Pra%C3%A7a_%281%29.jpg/960px-Pra%C3%A7a_%281%29.jpg?utm_source=x",
        responsiveUrls: { "1.5": "https://thumb.wikimedia.org/x", "2": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Pra%C3%A7a_%281%29.jpg/1920px-Pra%C3%A7a_%281%29.jpg" },
        descriptionurl: "https://commons.wikimedia.org/wiki/File:Pra%C3%A7a_(1).jpg",
        extmetadata: { Artist: { value: "<a href='x'>Ana Exemplo</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" }, ...about },
        ...over,
      },
    ],
  });

test("a photo that may be used, where Wikimedia's answer says its sizes are", () => {
  const base = "https://thumb.wikimedia.org/wikipedia/commons";
  assert.deepEqual(candidateOf(file(), "Exemplópolis"), {
    page: "Exemplópolis",
    url: `${base}/thumb/4/41/Pra%C3%A7a_%281%29.jpg/1920px-Pra%C3%A7a_%281%29.jpg`,
    preview: `${base}/thumb/4/41/Pra%C3%A7a_%281%29.jpg/960px-Pra%C3%A7a_%281%29.jpg`,
    credit: "Ana Exemplo, CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Pra%C3%A7a_(1).jpg",
  });
  const own = "https://upload.wikimedia.org/wikipedia/commons/4/41/Pra%C3%A7a_%281%29.jpg";
  assert.equal(candidateOf(file({ width: 1200 }), "x")?.url, own);
  const small = candidateOf(file({ width: 800, thumburl: undefined, responsiveUrls: undefined }), "x");
  assert.deepEqual([small?.url, small?.preview], [own, own]);
  // Without the larger one, the smaller; a size from elsewhere is as if it were not there.
  assert.match(candidateOf(file({ responsiveUrls: { "2": "https://example.com/wikipedia/commons/x.jpg" } }), "x")?.url ?? "", /\/960px-/);
  assert.equal(candidateOf(file({ thumburl: "https://example.com/wikipedia/commons/x.jpg", responsiveUrls: undefined }), "x"), null);
});

test("the browser takes a photo from the two hosts of Wikimedia's files and nowhere else", () => {
  for (const host of ["upload", "thumb"]) assert.equal(photoAt(`https://${host}.wikimedia.org/wikipedia/commons/4/41/X.jpg?a=b`), `https://${host}.wikimedia.org/wikipedia/commons/4/41/X.jpg`);
  for (const no of ["http://thumb.wikimedia.org/wikipedia/commons/4/41/X.jpg", "https://thumb.wikimedia.org.example.com/wikipedia/commons/4/41/X.jpg", "https://user@thumb.wikimedia.org/wikipedia/commons/4/41/X.jpg", "https://thumb.wikimedia.org/wikipedia/pt/4/41/X.jpg", "https://thumb.wikimedia.org/wikipedia/commons/4/41/X.svg", "", null]) assert.equal(photoAt(no), null);
});

test("anything missing, or from elsewhere, is not offered", () => {
  const no = (over: object, about?: object) => assert.equal(candidateOf(file(over, about), "x"), null);
  no({}, { Artist: undefined });
  no({}, { Artist: { value: "Unknown author" } });
  no({}, { Artist: { value: "<span> </span>" } });
  no({}, { LicenseShortName: undefined });
  no({}, { LicenseShortName: { value: "CC BY-NC 4.0" } });
  no({ mime: "image/svg+xml" });
  no({ url: "https://example.com/wikipedia/commons/4/41/x.jpg" });
  no({ url: "http://upload.wikimedia.org/wikipedia/commons/4/41/x.jpg" });
  no({ url: "https://upload.wikimedia.org/wikipedia/pt/4/41/x.jpg" });
  no({ descriptionurl: "https://example.com/wiki/File:x.jpg" });
  assert.equal(candidateOf(found({ title: "File:x.jpg", missing: true }), "x"), null);
  assert.equal(candidateOf(null, "x"), null);
});

test("a credit leads only to the page of a file at Commons", () => {
  assert.equal(sourceOf("https://commons.wikimedia.org/wiki/File:X.jpg?uselang=pt"), "https://commons.wikimedia.org/wiki/File:X.jpg");
  for (const no of ["https://commons.wikimedia.org/wiki/User:X", "javascript:alert(1)", "https://commons.wikimedia.org.example.com/wiki/File:X.jpg", "", null]) assert.equal(sourceOf(no), null);
});
