import { expect, test } from "vitest";
import { isTyping } from "./isTyping";

const el = (tagName: string, extra: Record<string, unknown> = {}) =>
  ({ tagName, isContentEditable: false, ...extra }) as unknown as EventTarget;

test("text fields take keys; sliders, checkboxes and buttons do not", () => {
  expect(isTyping(el("INPUT", { type: "text" }))).toBe(true);
  expect(isTyping(el("INPUT", { type: "number" }))).toBe(true);
  expect(isTyping(el("INPUT", { type: "search" }))).toBe(true);
  expect(isTyping(el("INPUT", {}))).toBe(true);
  expect(isTyping(el("TEXTAREA"))).toBe(true);
  expect(isTyping(el("SELECT"))).toBe(true);
  expect(isTyping(el("DIV", { isContentEditable: true }))).toBe(true);

  expect(isTyping(el("INPUT", { type: "range" }))).toBe(false);
  expect(isTyping(el("INPUT", { type: "checkbox" }))).toBe(false);
  expect(isTyping(el("BUTTON"))).toBe(false);
  expect(isTyping(el("DIV"))).toBe(false);
  expect(isTyping(null)).toBe(false);
});
