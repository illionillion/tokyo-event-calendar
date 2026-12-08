import { describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_KIND_CLICK,
  ANALYTICS_KIND_UTM,
  connpassUrlLabel,
  normalizePagePath,
  writeConnpassClick,
  writeUtmLanding,
} from "@/lib/analytics-store";

describe("normalizePagePath", () => {
  it("パス名だけを残す", () => {
    expect(normalizePagePath("/")).toBe("/");
    expect(normalizePagePath("/?date=2026-01-01")).toBe("/");
    expect(normalizePagePath("https://example.com/week")).toBe("/week");
  });
});

describe("connpassUrlLabel", () => {
  it("connpass の host と path を返す", () => {
    expect(connpassUrlLabel("https://connpass.com/event/123/?utm=1")).toBe(
      "connpass.com/event/123/"
    );
    expect(connpassUrlLabel("https://example.com/event/1")).toBe("");
  });
});

describe("writeUtmLanding", () => {
  it("Analytics Engine に UTM 着地を書く", () => {
    const writeDataPoint = vi.fn();
    const dataset = { writeDataPoint } as unknown as AnalyticsEngineDataset;

    writeUtmLanding(dataset, {
      source: "x",
      medium: "social",
      campaign: "2026-12-19",
      content: "lt",
      path: "/",
    });

    expect(writeDataPoint).toHaveBeenCalledWith({
      blobs: [ANALYTICS_KIND_UTM, "x", "social", "2026-12-19", "lt", "/"],
      doubles: [],
      indexes: ["2026-12-19"],
    });
  });
});

describe("writeConnpassClick", () => {
  it("クリックを書く", () => {
    const writeDataPoint = vi.fn();
    const dataset = { writeDataPoint } as unknown as AnalyticsEngineDataset;

    writeConnpassClick(dataset, {
      eventId: "390004",
      pagePath: "/",
      eventUrl: "https://connpass.com/event/390004/",
    });

    expect(writeDataPoint).toHaveBeenCalledWith({
      blobs: [
        ANALYTICS_KIND_CLICK,
        "390004",
        "/",
        "connpass.com/event/390004/",
      ],
      doubles: [],
      indexes: ["390004"],
    });
  });
});