import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PollDetail, Results } from "../api/types";
import { AnswerFlow } from "../pages/AnswerFlow";
import { ResultsView } from "./Results";
import { CornerCat, celebrate } from "./CornerCat";

const base: Omit<PollDetail, "questions"> = {
  id: 1, slug: "DEMO0001", title: "Опрос", description: null, status: "active", access_mode: "anonymous", visibility: "public",
  author: { id: 1, nickname: "kot", avatar_url: null, created_at: "" }, responses_count: 0, questions_count: 1, top_option: null,
  created_at: "", ends_at: null, allow_revote: false, comments_enabled: true, starts_at: null, max_votes: null, updated_at: "",
  published_at: "", finished_at: null, can_vote: true, has_voted: false, my_answers: [], results_available: false,
};
const single: PollDetail = { ...base, questions: [{ id: 10, text: "Какой язык?", type: "single", min_choices: 1, max_choices: 1, position: 1, options: [{ id: 1, text: "Python", position: 1 }, { id: 2, text: "Go", position: 2 }] }] };
const survey: PollDetail = {
  ...base,
  questions: [
    single.questions[0],
    { id: 11, text: "Какие темы?", type: "multiple", min_choices: 1, max_choices: 2, position: 2, options: [{ id: 3, text: "Веб", position: 1 }, { id: 4, text: "ИИ", position: 2 }, { id: 5, text: "Игры", position: 3 }] },
    { id: 12, text: "Нагрузка?", type: "scale", min_choices: 1, max_choices: 1, position: 3, options: [1, 2, 3, 4, 5].map((n) => ({ id: 20 + n, text: String(n), position: n })) },
  ],
};
const results: Results = { total_responses: 4, questions: [{ id: 10, text: "Какой язык?", type: "single", options: [{ id: 1, text: "Python", votes: 1, percent: 25 }, { id: 2, text: "Go", votes: 3, percent: 75 }] }] };

afterEach(() => vi.restoreAllMocks());

describe("прохождение опроса", () => {
  it("один вопрос: отправка доступна только после выбора", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(results), { status: 200 }));
    const done = vi.fn();
    render(<AnswerFlow poll={single} onDone={done} />);
    const send = screen.getByRole("button", { name: "Отправить" });
    expect(send).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: /Go/ }));
    expect(screen.getByRole("button", { name: /Go/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(send);
    expect(done).toHaveBeenCalledWith(results);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/polls/DEMO0001/vote");
    expect(JSON.parse(String(init?.body))).toEqual({ answers: [{ question_id: 10, option_ids: [2] }] });
  });

  it("анкета: обложка, шаги, лимит выбора и проверка ответов", async () => {
    render(<AnswerFlow poll={survey} onDone={vi.fn()} />);
    expect(screen.getByTestId("answer-cover")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Начать опрос/ }));
    expect(screen.getByText("Вопрос 1 из 3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Python/ }));
    await userEvent.click(screen.getByRole("button", { name: /Далее/ }));
    await userEvent.click(screen.getByRole("button", { name: /Веб/ }));
    await userEvent.click(screen.getByRole("button", { name: /ИИ/ }));
    expect(screen.getByRole("button", { name: /Игры/ })).toBeDisabled();
    expect(screen.getByText("Выберите от 1 до 2 · выбрано 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Далее/ }));
    expect(screen.getByRole("button", { name: /Проверить ответы/ })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "4" }));
    await userEvent.click(screen.getByRole("button", { name: /Проверить ответы/ }));
    expect(screen.getByTestId("answer-review")).toHaveTextContent("Веб, ИИ");
    expect(screen.getByRole("button", { name: "Отправить ответы" })).toBeEnabled();
  });

  it("ошибка сервера показывается пользователю", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ detail: "Вы уже голосовали в этом опросе." }), { status: 409 }));
    render(<AnswerFlow poll={single} onDone={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Python/ }));
    await userEvent.click(screen.getByRole("button", { name: "Отправить" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Вы уже голосовали в этом опросе.");
  });
});

describe("результаты", () => {
  it("варианты отсортированы по голосам, проценты и котики на шкалах", () => {
    render(<ResultsView results={results} />);
    const rows = screen.getAllByTestId("result-row");
    expect(rows[0]).toHaveTextContent("Go");
    expect(rows[0]).toHaveTextContent("75%");
    expect(screen.getByRole("img", { name: "Python: 25%, голосов 1" })).toBeInTheDocument();
  });

  it("анкета показывает карточки по вопросам и среднюю оценку шкалы", async () => {
    const r: Results = {
      total_responses: 2,
      questions: [
        results.questions[0],
        { id: 12, text: "Нагрузка?", type: "scale", options: [1, 2, 3, 4, 5].map((n) => ({ id: n, text: String(n), votes: n === 3 || n === 4 ? 1 : 0, percent: n === 3 || n === 4 ? 50 : 0 })) },
        { id: 13, text: "Формат?", type: "single", options: [{ id: 30, text: "Очно", votes: 2, percent: 100 }, { id: 31, text: "Онлайн", votes: 0, percent: 0 }] },
        { id: 14, text: "Домашки?", type: "single", options: [{ id: 40, text: "Нет", votes: 2, percent: 100 }, { id: 41, text: "Да", votes: 0, percent: 0 }] },
      ],
    };
    render(<ResultsView results={r} />);
    expect(screen.getAllByTestId("survey-question")).toHaveLength(4);
    expect(screen.getByTestId("scale-avg")).toHaveTextContent("3,5");
    expect(screen.getByText(/Лидер:/)).toHaveTextContent("Нет · 100%");
    await userEvent.click(screen.getByRole("button", { name: "Развернуть все" }));
    expect(screen.queryByText(/Лидер:/)).toBeNull();
  });
});

describe("котик в углу", () => {
  it("после голоса танцует и говорит реплику", () => {
    vi.useFakeTimers();
    render(<CornerCat />);
    expect(screen.queryByTestId("cat-say")).toBeNull();
    act(() => celebrate());
    expect(screen.getByTestId("cat-say")).toHaveTextContent("Голос принят! Мур");
    expect(screen.getByTestId("corner-cat")).toHaveClass("dance");
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByTestId("cat-say")).toBeNull();
    vi.useRealTimers();
  });
});
