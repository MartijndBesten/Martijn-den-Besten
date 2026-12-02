// Antwoord van Claude terugplaatsen (besluit Martijn 01-12-2026: kopiëren en terugplaatsen zo eenvoudig mogelijk).
import { describe, expect, it } from "vitest";
import { haalJson } from "../worker/gemeente/ai";

describe("antwoord inlezen: tolerant voor wat er rond de JSON staat", () => {
  it("leest JSON met tekst en een codeblok eromheen", () => {
    expect(haalJson('Hier is de uitwerking:\n```json\n{"thema": "Advent", "kort": "x"}\n```\nSucces met de controle!')).toEqual({ thema: "Advent", kort: "x" });
    expect(haalJson('﻿  {"thema": "A"}  ')).toEqual({ thema: "A" });
  });
  it("leest een antwoord dat in twee delen is geplakt (‘ga verder’)", () => {
    const deel1 = '```json\n{"thema": "Advent", "groepen": {"kinderen": {"jong": {"titel": "De ko';
    const deel2 = '```json\nning komt"}}}}\n```';
    expect(haalJson(deel1 + "\n\n" + deel2)).toEqual({ thema: "Advent", groepen: { kinderen: { jong: { titel: "De koning komt" } } } });
  });
  it("vergeeft een komma te veel voor } of ]", () => {
    expect(haalJson('{"a": [1, 2,], "b": {"c": 1,},}')).toEqual({ a: [1, 2], b: { c: 1 } });
  });
  it("zegt duidelijk wat er mis is", () => {
    expect(() => haalJson('{"thema": "Advent", "kort": "nog niet')).toThrow(/niet compleet.*ga verder/);
    expect(() => haalJson("Sorry, ik kan dit niet doen.")).toThrow(/geen JSON/);
    expect(() => haalJson('{"thema": "Advent" "kort": "x"}')).toThrow(/fout in rond regel 1/);
  });
});
