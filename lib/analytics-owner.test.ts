import { describe, expect, it } from "vitest";
import {
  OWNER_CLEAR_QUERY_VALUE,
  readOwnerFromCookieHeader,
  resolveOwnerTokenMatch,
  timingSafeEqual,
} from "@/lib/analytics-owner";

describe("timingSafeEqual", () => {
  it("一致するときだけ true", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("ab", "abc")).toBe(false);
  });
});

describe("resolveOwnerTokenMatch", () => {
  it("シークレット未設定時は誰もオーナーにならない", () => {
    expect(resolveOwnerTokenMatch("anything", undefined)).toBe(false);
    expect(resolveOwnerTokenMatch("anything", "")).toBe(false);
  });

  it("合言葉が一致したときだけ true", () => {
    expect(resolveOwnerTokenMatch("pass", "pass")).toBe(true);
    expect(resolveOwnerTokenMatch("wrong", "pass")).toBe(false);
  });
});

describe("readOwnerFromCookieHeader", () => {
  it("オーナー Cookie を読み取る", () => {
    expect(readOwnerFromCookieHeader("tec_owner=1; other=x")).toBe(true);
    expect(readOwnerFromCookieHeader("tec_owner=0")).toBe(false);
    expect(readOwnerFromCookieHeader(null)).toBe(false);
  });
});

describe("OWNER_CLEAR_QUERY_VALUE", () => {
  it("解除用の固定値", () => {
    expect(OWNER_CLEAR_QUERY_VALUE).toBe("clear");
  });
});
