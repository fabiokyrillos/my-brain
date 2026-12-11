import { describe, expect, it } from "vitest";

import { decodeCsv, parseCsv } from "./csv";

/**
 * Task 1.1 (ADR-209). The file is the owner's own spreadsheet, saved as CSV by
 * whatever program he used: comma or semicolon, UTF-8 or Windows-1252, quoted
 * cells, line breaks inside quotes. Every row below is invented.
 */
describe("decodeCsv", () => {
  it("reads UTF-8 and drops the byte-order mark", () => {
    const bytes = new TextEncoder().encode("﻿Data;Descrição\n01/12/2026;Pão");
    expect(decodeCsv(bytes)).toBe("Data;Descrição\n01/12/2026;Pão");
  });

  it("falls back to Windows-1252 when the bytes are not UTF-8", () => {
    // "Descrição" as a pt-BR spreadsheet saves it: ç = 0xE7, ã = 0xE3.
    const bytes = Uint8Array.from([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]);
    expect(decodeCsv(bytes)).toBe("Descrição");
  });
});

describe("parseCsv", () => {
  it("splits on commas", () => {
    expect(parseCsv("a,b,c\n1,2,3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
  });

  it("splits on semicolons when the header has more of them", () => {
    expect(parseCsv("Data;Valor;Descrição\n01/12/2026;1.234,56;Pão, queijo")).toEqual([
      ["Data", "Valor", "Descrição"],
      ["01/12/2026", "1.234,56", "Pão, queijo"],
    ]);
  });

  it("splits on tabs when the header has more of them", () => {
    expect(parseCsv("Data\tValor\n01/12/2026\t10")).toEqual([["Data", "Valor"], ["01/12/2026", "10"]]);
  });

  it("keeps a delimiter, a doubled quote and a line break inside quotes", () => {
    expect(parseCsv('Descrição,Valor\n"Pão, ""o bom""\nda esquina",10')).toEqual([
      ["Descrição", "Valor"],
      ['Pão, "o bom"\nda esquina', "10"],
    ]);
  });

  it("accepts CRLF and drops empty rows", () => {
    expect(parseCsv("a,b\r\n1,2\r\n\r\n,\r\n3,4\r\n")).toEqual([["a", "b"], ["1", "2"], ["3", "4"]]);
  });

  it("trims the spaces around a cell", () => {
    expect(parseCsv(" a , b \n 1 , 2 ")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("returns nothing for an empty file", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("\n\n")).toEqual([]);
  });
});
