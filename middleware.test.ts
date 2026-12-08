import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { middleware } from "./middleware";

function request(ua: string | null, path = "/", search = ""): NextRequest {
  const headers = new Headers();
  if (ua !== null) headers.set("user-agent", ua);
  return new NextRequest(new URL(`http://localhost:3000${path}${search}`), { headers });
}

describe("middleware", () => {
  const originalOwnerToken = process.env.OWNER_TOKEN;

  afterEach(() => {
    if (originalOwnerToken === undefined) delete process.env.OWNER_TOKEN;
    else process.env.OWNER_TOKEN = originalOwnerToken;
  });

  it("owner_clear=1 で Cookie を消してリダイレクトする", () => {
    const response = middleware(request("Mozilla/5.0 Chrome/120.0.0.0", "/", "?owner_clear=1"));
    expect(response.status).toBe(307);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("tec_owner=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("合言葉が一致するときだけオーナー Cookie を付ける", () => {
    process.env.OWNER_TOKEN = "test-passphrase";
    const response = middleware(
      request("Mozilla/5.0 Chrome/120.0.0.0", "/", "?owner=test-passphrase&date=2026-10-20")
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/?date=2026-10-20");
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("tec_owner=1");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("tec_owner_client=1");
  });

  it("シークレット未設定や不一致のときはオーナー Cookie を付けない", () => {
    delete process.env.OWNER_TOKEN;
    const response = middleware(request("Mozilla/5.0 Chrome/120.0.0.0", "/", "?owner=guess"));
    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toBeNull();
  });

  it("通常のブラウザはそのまま通し、共有キャッシュは UA で分ける", () => {
    const response = middleware(request("Mozilla/5.0 Chrome/120.0.0.0"));
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBeNull();
    expect(response.headers.get("Vary")).toBe(
      "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, User-Agent"
    );
  });

  it("クローラーは /crawler へ書き換え、共有キャッシュに入れない", () => {
    const response = middleware(
      request(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        "/",
        "?date=2026-10-20&view=week"
      )
    );
    const rewrite = response.headers.get("x-middleware-rewrite");
    expect(rewrite).toContain("/crawler?date=2026-10-20&view=week");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toBe(
      "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, User-Agent"
    );
  });
});
