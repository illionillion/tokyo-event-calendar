import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeWeeklyFeedFiles } from "@/lib/weekly-feed-build";
import type { Event } from "@/lib/types";

describe("writeWeeklyFeedFiles", () => {
  it("public/feed に XML を書く", async () => {
    const publicDir = await mkdtemp(path.join(os.tmpdir(), "tec-feed-"));
    const now = new Date("2026-12-13T09:00:00+09:00");
    const events: Event[] = [
      {
        id: "1",
        title: "Test LT",
        catch: null,
        description: null,
        date: "2026-12-13",
        start: "19:00",
        end: "21:00",
        startedAt: "2026-12-13T19:00:00+09:00",
        endedAt: "2026-12-13T21:00:00+09:00",
        format: "offline",
        area: "渋谷",
        venueName: "会場",
        address: null,
        limit: null,
        accepted: 0,
        tags: ["LT"],
        url: "https://example.com/event/1/",
        imageUrl: null,
        cancelled: false,
      },
    ];

    await writeWeeklyFeedFiles(publicDir, events, now);
    const xml = await readFile(path.join(publicDir, "feed", "weekly-lt.xml"), "utf8");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("weekly-lt.xml");
    expect(xml).toContain("Test LT");
  });
});
