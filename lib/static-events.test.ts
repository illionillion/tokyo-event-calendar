import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays } from "@/lib/dates";
import {
  countFeedAssetFetches,
  feedWeekDates,
  FEED_ASSET_SUBREQUEST_BUDGET,
  loadFeedEvents,
} from "@/lib/static-events";
import { weekDates } from "@/lib/week";

const { readFileMock } = vi.hoisted(() => ({ readFileMock: vi.fn() }));

vi.mock("node:fs/promises", () => ({
  readFile: readFileMock,
  default: { readFile: readFileMock },
}));

const contextKey = Symbol.for("__cloudflare-context__");

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[contextKey];
  readFileMock.mockReset();
});

describe("feedWeekDates", () => {
  it("6 週分でもサブリクエスト予算内", () => {
    const starts = Array.from(
      { length: 6 },
      (_, index) => weekDates(addDays("2026-12-07", -7 * index))[0]!
    );
    expect(feedWeekDates(starts)).toHaveLength(42);
    expect(feedWeekDates(starts).length).toBeLessThanOrEqual(FEED_ASSET_SUBREQUEST_BUDGET);
  });
});

describe("loadFeedEvents", () => {
  it("公開済み週の日別 JSON を順に読む", async () => {
    const now = new Date("2026-12-13T09:00:00+09:00");
    const startsFetchCount = countFeedAssetFetches("2026-12-13", now);
    expect(startsFetchCount).toBeGreaterThan(0);
    expect(startsFetchCount).toBeLessThanOrEqual(FEED_ASSET_SUBREQUEST_BUDGET);

    readFileMock.mockImplementation(async (filePath: string) => {
      if (filePath.endsWith("2026-12-13.json")) {
        return JSON.stringify([{ id: "1", title: "LT" }]);
      }
      if (filePath.endsWith(".json")) {
        return JSON.stringify([]);
      }
      throw new Error(`unexpected ${filePath}`);
    });

    const events = await loadFeedEvents("2026-12-13", now);
    expect(events.some((event) => event.id === "1")).toBe(true);
    expect(readFileMock.mock.calls.length).toBe(startsFetchCount);
  });

  it("ASSETS があるときは fetch を日数分だけ順に呼ぶ", async () => {
    const fetchMock = vi.fn(async (input: string) => {
      const path = new URL(input).pathname;
      if (path.endsWith("2026-12-13.json")) {
        return new Response(JSON.stringify([{ id: "a", title: "A" }]), { status: 200 });
      }
      return new Response("[]", { status: 200 });
    });

    (globalThis as Record<symbol, unknown>)[contextKey] = {
      env: { ASSETS: { fetch: fetchMock } },
    };

    const now = new Date("2026-12-13T09:00:00+09:00");
    const expected = countFeedAssetFetches("2026-12-13", now);

    const events = await loadFeedEvents("2026-12-13", now);
    expect(events.find((event) => event.id === "a")).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(expected);
    for (let index = 1; index < fetchMock.mock.calls.length; index += 1) {
      expect(fetchMock.mock.invocationCallOrder[index]).toBeGreaterThan(
        fetchMock.mock.invocationCallOrder[index - 1]!
      );
    }
  });
});
