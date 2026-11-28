import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLiveResults } from "./live";

// WebSocket сразу закрывается — хук переходит на запасной опрос GET /results раз в 3 секунды.
class ClosedSocket {
  onopen: (() => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor() {
    setTimeout(() => this.onclose?.({ code: 1006 }), 0);
  }
  close() {}
}

function Probe() {
  const { mode } = useLiveResults("abcd1234", true);
  return <span data-testid="mode">{mode}</span>;
}

const resultsCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).includes("/results")).length;

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("useLiveResults: запасной опрос сервера", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ questions: [], total_responses: 0 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("WebSocket", ClosedSocket);
  });

  afterEach(() => {
    setHidden(false);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function start() {
    const view = render(<Probe />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(view.getByTestId("mode").textContent).toBe("poll");
    return view;
  }

  it("в открытой вкладке запрашивает результаты каждые 3 секунды", async () => {
    await start();
    const before = resultsCalls(fetchMock);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(resultsCalls(fetchMock) - before).toBe(3);
  });

  it("в фоновой вкладке не шлёт запросы, а при возврате сразу обновляет", async () => {
    await start();
    setHidden(true);
    const before = resultsCalls(fetchMock);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(resultsCalls(fetchMock)).toBe(before);
    await act(async () => {
      setHidden(false);
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(resultsCalls(fetchMock)).toBe(before + 1);
  });

  it("после ухода со страницы опрос прекращается", async () => {
    const view = await start();
    view.unmount();
    const before = resultsCalls(fetchMock);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(resultsCalls(fetchMock)).toBe(before);
  });
});
