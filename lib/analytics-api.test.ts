import { afterEach, describe, expect, it, vi } from "vitest";

const getCloudflareContext = vi.fn();
const cookiesMock = vi.fn();

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext,
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

describe("analytics API routes", () => {
  afterEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("UTM API はオーナー Cookie があると記録しない", async () => {
    cookiesMock.mockResolvedValue({
      get: (name: string) => (name === "tec_owner" ? { value: "1" } : undefined),
    });
    const { POST } = await import("@/app/api/analytics/utm/route");
    const response = await POST(
      new Request("http://localhost/api/analytics/utm", {
        method: "POST",
        body: JSON.stringify({ source: "x" }),
        headers: { "content-type": "application/json" },
      })
    );
    expect(response.status).toBe(204);
    expect(getCloudflareContext).not.toHaveBeenCalled();
  });

  it("クリック API は Analytics Engine に書き込む", async () => {
    const writeDataPoint = vi.fn();
    cookiesMock.mockResolvedValue({ get: () => undefined });
    getCloudflareContext.mockResolvedValue({
      env: { ANALYTICS: { writeDataPoint } },
    });

    const { POST } = await import("@/app/api/analytics/click/route");
    const response = await POST(
      new Request("http://localhost/api/analytics/click", {
        method: "POST",
        body: JSON.stringify({
          eventId: "390004",
          eventUrl: "https://connpass.com/event/390004/",
          pagePath: "/",
        }),
        headers: { "content-type": "application/json" },
      })
    );

    expect(response.status).toBe(204);
    expect(writeDataPoint).toHaveBeenCalledOnce();
  });
});
