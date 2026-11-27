export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export const answersWord = (n: number) => `${n} ${plural(n, "ответ", "ответа", "ответов")}`;
export const questionsWord = (n: number) => `${n} ${plural(n, "вопрос", "вопроса", "вопросов")}`;

export function formatDate(iso: string | null | undefined, withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatPercent(p: number) {
  return `${Math.round(p)}%`;
}

/** Строка срока: «до 20 ноября», «бессрочный», «завершён 3 ноября». */
export function deadline(poll: { status: string; ends_at: string | null; finished_at?: string | null }) {
  if (poll.status === "finished") return `завершён ${formatDate(poll.finished_at ?? poll.ends_at)}`.trim();
  if (poll.ends_at) return `до ${formatDate(poll.ends_at)}`;
  return "бессрочный";
}

/** datetime-local (локальное время) → ISO с часовым поясом для API. */
export function localToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function isoToLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const STATUS_LABEL: Record<string, string> = { draft: "Черновик", active: "Активен", finished: "Завершён" };
export const TYPE_LABEL: Record<string, string> = { single: "Один ответ", multiple: "Несколько ответов", scale: "Шкала 1–5" };
