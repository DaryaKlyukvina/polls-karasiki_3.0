import { describe, expect, it } from "vitest";
import { emptyQuestion, toInput, validateQuestions, type DraftQuestion } from "./constructor";

const q = (patch: Partial<DraftQuestion>): DraftQuestion => ({ ...emptyQuestion(), text: "Вопрос", options: ["А", "Б"], ...patch });

describe("конструктор опроса", () => {
  it("корректный опрос проходит проверку", () => {
    expect(validateQuestions([q({})])).toEqual([]);
  });
  it("нужен хотя бы один вопрос", () => {
    expect(validateQuestions([])).toContain("Добавьте хотя бы один вопрос.");
  });
  it("вопрос без текста и с пустым вариантом отклоняется", () => {
    const errs = validateQuestions([q({ text: " ", options: ["А", ""] })]);
    expect(errs).toContain("Вопрос 1: введите текст вопроса.");
    expect(errs).toContain("Вопрос 1: нужно минимум 2 варианта.");
  });
  it("не больше 10 вариантов", () => {
    expect(validateQuestions([q({ options: Array.from({ length: 11 }, (_, i) => `${i}`) })])).toContain("Вопрос 1: не больше 10 вариантов.");
  });
  it("границы множественного выбора проверяются", () => {
    expect(validateQuestions([q({ type: "multiple", min_choices: 3, max_choices: 2 })]).length).toBe(1);
  });
  it("шкала отправляется без вариантов — их создаёт сервер", () => {
    expect(toInput([q({ type: "scale", options: [] })])).toEqual([{ text: "Вопрос", type: "scale" }]);
  });
  it("множественный выбор отправляет границы, текст обрезается", () => {
    expect(toInput([q({ type: "multiple", text: " Темы ", min_choices: 1, max_choices: 2, options: [" А", "Б "] })])).toEqual([
      { text: "Темы", type: "multiple", min_choices: 1, max_choices: 2, options: [{ text: "А" }, { text: "Б" }] },
    ]);
  });
});
