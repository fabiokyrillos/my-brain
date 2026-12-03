import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Prose, proseBlocks, proseSpans } from "./prose";

describe("a turn is set as prose", () => {
  it("ends a paragraph at a blank line and keeps a single break inside one", () => {
    expect(proseBlocks("Primeira linha\nsegunda linha\n\nOutro parágrafo")).toEqual([
      { kind: "paragraph", text: "Primeira linha\nsegunda linha" },
      { kind: "paragraph", text: "Outro parágrafo" },
    ]);
  });

  it("reads consecutive marked lines as a list, numbered or not", () => {
    expect(proseBlocks("Faltam três coisas:\n1. Revisar\n2) Confirmar\n\n- um\n• dois\n* três\nFim.")).toEqual([
      { kind: "paragraph", text: "Faltam três coisas:" },
      { kind: "ordered", items: ["Revisar", "Confirmar"] },
      { kind: "unordered", items: ["um", "dois", "três"] },
      { kind: "paragraph", text: "Fim." },
    ]);
  });

  it("keeps an indented line with the item above it", () => {
    expect(proseBlocks("- um\n  ainda um\n- dois")).toEqual([{ kind: "unordered", items: ["um\nainda um", "dois"] }]);
  });

  it("does not take a date or a negative number for a list", () => {
    expect(proseBlocks("2026 foi um bom ano.\n-5 graus em Curitiba.")).toEqual([
      { kind: "paragraph", text: "2026 foi um bom ano.\n-5 graus em Curitiba." },
    ]);
  });

  it("has no block for an empty text", () => {
    expect(proseBlocks("")).toEqual([]);
    expect(proseBlocks("\n \n")).toEqual([]);
  });

  it("renders text, never markup", () => {
    const { container } = render(<Prose className="chat-message-body" text={"<b>oi</b> **<i>forte</i>**\n\n1. <img src=x>"} />);
    expect(container.querySelector("b, i, img")).toBeNull();
    expect(container.querySelector(".chat-message-body > p")?.textContent).toBe("<b>oi</b> <i>forte</i>");
    expect(container.querySelector(".chat-message-body > p > strong")?.textContent).toBe("<i>forte</i>");
    expect(container.querySelector(".chat-message-body > ol > li")?.textContent).toBe("<img src=x>");
  });

  it("reads a closed strong pair and drops its marks", () => {
    expect(proseSpans("Faltam **8 parcelas** de **R$ 488,20** cada.")).toEqual([
      { strong: false, text: "Faltam " },
      { strong: true, text: "8 parcelas" },
      { strong: false, text: " de " },
      { strong: true, text: "R$ 488,20" },
      { strong: false, text: " cada." },
    ]);
    const { container } = render(<Prose text={"Total: **R$ 4.427,94**\n\n- **Camila**, em 10/07"} />);
    expect(container.querySelector("p")?.textContent).toBe("Total: R$ 4.427,94");
    expect(container.querySelector("p > strong")?.textContent).toBe("R$ 4.427,94");
    expect(container.querySelector("li > strong")?.textContent).toBe("Camila");
  });

  it("shows anything that is not a closed pair as written", () => {
    for (const text of ["Faltam **8 parcelas", "2 ** 3 ** 4", "****", "a * b * c", "**um\ndois**", "** solto **"]) {
      expect(proseSpans(text)).toEqual([{ strong: false, text }]);
    }
    expect(proseSpans("")).toEqual([]);
  });
});
