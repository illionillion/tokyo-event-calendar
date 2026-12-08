import { afterEach, describe, expect, it, vi } from "vitest";
import { loadAllEvents, loadEventIndex } from "@/lib/static-events";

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

describe("loadEventIndex / loadAllEvents", () => {
  it("public の index と日別 JSON をつなげて読む", async () => {
    readFileMock.mockImplementation(async (filePath: string) => {
      if (filePath.endsWith("index.json")) {
        return JSON.stringify({
          generatedAt: "2026-01-01T00:00:00.000Z",
          dates: { "2026-12-13": 1 },
        });
      }
      if (filePath.endsWith("2026-12-13.json")) {
        return JSON.stringify([{ id: "1", title: "LT" }]);
      }
      throw new Error(`unexpected ${filePath}`);
    });

    await expect(loadEventIndex()).resolves.toEqual({
      generatedAt: "2026-01-01T00:00:00.000Z",
      dates: { "2026-12-13": 1 },
    });
    await expect(loadAllEvents()).resolves.toEqual([{ id: "1", title: "LT" }]);
  });
});
