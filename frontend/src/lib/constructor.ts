import type { PollDetail, PollInput, QuestionInput, QuestionType } from "../api/types";

export interface DraftQuestion {
  key: string;
  text: string;
  type: QuestionType;
  min_choices: number;
  max_choices: number;
  options: string[];
}

let seq = 0;
export const newKey = () => `q${Date.now().toString(36)}${(seq++).toString(36)}`;

export const emptyQuestion = (type: QuestionType = "single"): DraftQuestion => ({
  key: newKey(),
  text: "",
  type,
  min_choices: 1,
  max_choices: type === "multiple" ? 2 : 1,
  options: type === "scale" ? [] : ["", ""],
});

export function fromPoll(p: PollDetail): DraftQuestion[] {
  return p.questions.map((q) => ({
    key: newKey(),
    text: q.text,
    type: q.type,
    min_choices: q.min_choices,
    max_choices: q.max_choices,
    options: q.type === "scale" ? [] : q.options.map((o) => o.text),
  }));
}

/** Проверка конструктора до отправки (те же правила, что на сервере). */
export function validateQuestions(qs: DraftQuestion[]): string[] {
  const errors: string[] = [];
  if (qs.length === 0) errors.push("Добавьте хотя бы один вопрос.");
  qs.forEach((q, i) => {
    const n = i + 1;
    if (!q.text.trim()) errors.push(`Вопрос ${n}: введите текст вопроса.`);
    if (q.type !== "scale") {
      const filled = q.options.filter((o) => o.trim());
      if (filled.length < 2) errors.push(`Вопрос ${n}: нужно минимум 2 варианта.`);
      if (q.options.length > 10) errors.push(`Вопрос ${n}: не больше 10 вариантов.`);
      if (filled.length !== q.options.length) errors.push(`Вопрос ${n}: заполните или удалите пустые варианты.`);
      if (q.type === "multiple" && !(1 <= q.min_choices && q.min_choices <= q.max_choices && q.max_choices <= q.options.length))
        errors.push(`Вопрос ${n}: проверьте, сколько вариантов можно выбрать.`);
    }
  });
  return errors;
}

export function toInput(qs: DraftQuestion[]): QuestionInput[] {
  return qs.map((q) => {
    if (q.type === "scale") return { text: q.text.trim(), type: "scale" };
    const base: QuestionInput = { text: q.text.trim(), type: q.type, options: q.options.map((t) => ({ text: t.trim() })) };
    if (q.type === "multiple") {
      base.min_choices = q.min_choices;
      base.max_choices = q.max_choices;
    }
    return base;
  });
}

export type Settings = Omit<PollInput, "questions">;
