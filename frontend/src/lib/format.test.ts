import { describe, expect, it } from "vitest";
import { extractCode } from "./code";
import { answersWord, deadline, localToIso, plural, questionsWord } from "./format";

describe("форматирование", () => {
  it("склоняет числительные", () => {
    expect([1, 2, 5, 11, 21, 112].map((n) => plural(n, "ответ", "ответа", "ответов"))).toEqual(["ответ", "ответа", "ответов", "ответов", "ответ", "ответов"]);
    expect(answersWord(48)).toBe("48 ответов");
    expect(questionsWord(3)).toBe("3 вопроса");
  });
  it("показывает срок опроса", () => {
    expect(deadline({ status: "active", ends_at: null })).toBe("бессрочный");
    expect(deadline({ status: "active", ends_at: "2026-11-20T10:00:00Z" })).toMatch(/^до 20 ноября/);
    expect(deadline({ status: "finished", ends_at: null, finished_at: "2026-11-03T10:00:00Z" })).toMatch(/^завершён 3 ноября/);
  });
  it("пустая дата из формы не отправляется", () => {
    expect(localToIso("")).toBeNull();
    expect(localToIso("2026-12-01T10:00")).toMatch(/^2026-12-01T/);
  });
});

describe("код опроса", () => {
  it("принимает код из 8 символов и ссылку", () => {
    expect(extractCode(" DEMO0001 ")).toBe("DEMO0001");
    expect(extractCode("https://polls.example/p/k7Rm2xQa")).toBe("k7Rm2xQa");
    expect(extractCode("http://localhost:5173/p/DEMO0002?x=1")).toBe("DEMO0002");
  });
  it("отклоняет неверный код", () => {
    expect(extractCode("DEMO01")).toBeNull();
    expect(extractCode("ДЕМО0001")).toBeNull();
    expect(extractCode("abc/def")).toBeNull();
  });
});
