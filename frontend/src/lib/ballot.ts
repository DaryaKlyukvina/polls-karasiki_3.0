import type { Question } from "../api/types";

export type Picks = Record<number, number[]>; // question_id → option_ids

export function hint(q: Question, picked: number[]) {
  if (q.type === "multiple") return `Выберите от ${q.min_choices} до ${q.max_choices} · выбрано ${picked.length}`;
  if (q.type === "scale") return "Выберите оценку от 1 до 5";
  return "Выберите один вариант";
}

export function isValid(q: Question, picked: number[] = []) {
  if (q.type === "multiple") return picked.length >= q.min_choices && picked.length <= q.max_choices;
  return picked.length === 1;
}

/** Нажатие на вариант: одиночный выбор заменяет, множественный — переключает в пределах max. */
export function toggle(q: Question, picked: number[], optionId: number): number[] {
  if (q.type !== "multiple") return [optionId];
  if (picked.includes(optionId)) return picked.filter((x) => x !== optionId);
  if (picked.length >= q.max_choices) return picked;
  return [...picked, optionId];
}

export function toBallot(questions: Question[], picks: Picks) {
  return { answers: questions.map((q) => ({ question_id: q.id, option_ids: picks[q.id] ?? [] })) };
}

export function picksFrom(myAnswers: { question_id: number; option_ids: number[] }[]): Picks {
  return Object.fromEntries(myAnswers.map((a) => [a.question_id, a.option_ids]));
}
