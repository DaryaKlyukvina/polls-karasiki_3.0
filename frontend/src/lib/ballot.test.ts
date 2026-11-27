import { describe, expect, it } from "vitest";
import type { Question } from "../api/types";
import { hint, isValid, picksFrom, toBallot, toggle } from "./ballot";

const q = (type: Question["type"], min = 1, max = 1): Question => ({
  id: 7, text: "Вопрос", type, min_choices: min, max_choices: max, position: 1,
  options: [1, 2, 3, 4].map((id) => ({ id, text: `В${id}`, position: id })),
});

describe("правила выбора ответа", () => {
  it("одиночный выбор заменяет предыдущий вариант", () => {
    expect(toggle(q("single"), [1], 2)).toEqual([2]);
  });
  it("множественный выбор переключает вариант", () => {
    const m = q("multiple", 1, 3);
    expect(toggle(m, [1], 2)).toEqual([1, 2]);
    expect(toggle(m, [1, 2], 1)).toEqual([2]);
  });
  it("нельзя отметить больше max_choices", () => {
    expect(toggle(q("multiple", 1, 2), [1, 2], 3)).toEqual([1, 2]);
  });
  it("проверяет границы min и max", () => {
    const m = q("multiple", 2, 3);
    expect(isValid(m, [1])).toBe(false);
    expect(isValid(m, [1, 2])).toBe(true);
    expect(isValid(m, [1, 2, 3, 4])).toBe(false);
    expect(isValid(q("single"), [])).toBe(false);
    expect(isValid(q("scale"), [3])).toBe(true);
  });
  it("подсказка показывает число выбранных вариантов", () => {
    expect(hint(q("multiple", 1, 3), [1, 2])).toBe("Выберите от 1 до 3 · выбрано 2");
    expect(hint(q("scale"), [])).toBe("Выберите оценку от 1 до 5");
  });
  it("собирает тело запроса голосования по всем вопросам", () => {
    expect(toBallot([q("single")], { 7: [2] })).toEqual({ answers: [{ question_id: 7, option_ids: [2] }] });
    expect(toBallot([q("single")], {})).toEqual({ answers: [{ question_id: 7, option_ids: [] }] });
  });
  it("восстанавливает прежние ответы для перепрохождения", () => {
    expect(picksFrom([{ question_id: 7, option_ids: [1, 3] }])).toEqual({ 7: [1, 3] });
  });
});
