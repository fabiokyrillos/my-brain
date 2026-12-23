import assert from "node:assert/strict";
import { test } from "node:test";
import { type FormField, written } from "./form-changes.ts";

const input = (value: string, more: Partial<FormField> = {}): FormField => ({ tagName: "INPUT", type: "text", name: "x", value, ...more });
const form = () => [input("Feira"), input("a", { type: "radio", checked: true }), input("b", { type: "radio", checked: false }), { tagName: "SELECT", type: "select-one", name: "y", value: "pix" }, { tagName: "TEXTAREA", type: "textarea", name: "z", value: "" }];

test("a form with nothing touched is not changed, nor one put back as it was", () => {
  assert.equal(written(form()), written(form()));
  const typed = form();
  typed[0].value = "Feira de sábado";
  assert.notEqual(written(typed), written(form()));
  typed[0].value = "Feira";
  assert.equal(written(typed), written(form()));
});

test("each kind of field counts: a text, a choice, a mark, a hidden one, one with no name", () => {
  const change = (at: number, more: Partial<FormField>) => written(form().map((f, i) => (i === at ? { ...f, ...more } : f)));
  for (const other of [change(0, { value: "" }), change(1, { checked: false }), change(2, { checked: true }), change(3, { value: "cash" }), change(4, { value: "x" })]) assert.notEqual(other, written(form()));
  assert.notEqual(written([input("1", { type: "hidden" })]), written([input("2", { type: "hidden" })]));
});

test("a field that came or went is a change, and what is typed in one is not taken for another's", () => {
  assert.notEqual(written([...form(), input("")]), written(form()));
  assert.notEqual(written([input("ab"), input("c")]), written([input("a"), input("bc")]));
});

test("a field with no name is a change only once something is typed in it, wherever it came from", () => {
  assert.equal(written([...form(), input("", { name: "" })]), written(form()));
  assert.notEqual(written([...form(), input("agu", { name: "" })]), written(form()));
});

test("a button says nothing: the second press of what deletes is no change", () => {
  const button = (type: string, tagName = "BUTTON") => ({ tagName, type, name: "", value: "x" });
  assert.equal(written([...form(), button("submit"), button("button"), button("submit", "INPUT")]), written(form()));
});
