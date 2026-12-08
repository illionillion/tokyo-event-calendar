import { type NextRequest, NextResponse } from "next/server";
import { CRAWLER_PATH, isCrawler } from "@/lib/bots";
import {
  clearOwnerCookieOptions,
  OWNER_CLEAR_QUERY_PARAM,
  OWNER_CLEAR_QUERY_VALUE,
  OWNER_CLIENT_COOKIE_NAME,
  OWNER_COOKIE_NAME,
  OWNER_COOKIE_VALUE,
  ownerCookieOptions,
  resolveOwnerTokenMatch,
} from "@/lib/analytics-owner";

/**
 * クローラーには `/` の静的ページ（イベントはブラウザが読む）の代わりに、
 * サーバーで描く軽いページを同じ URL で返す。クエリはそのまま渡す。
 *
 * Next.js 16 の proxy.ts は Node.js ランタイム固定で、OpenNext（Cloudflare）での対応がまだ実験的なため、
 * Edge ランタイムで動く従来の middleware.ts を使う。
 */
export function middleware(request: NextRequest): NextResponse {
  const ownerRedirect = handleOwnerQuery(request);
  if (ownerRedirect) return distinguishUserAgent(ownerRedirect);

  if (!isCrawler(request.headers.get("user-agent"))) {
    // 静的な `/` は共有キャッシュに乗る。UA を Vary に入れ、クローラーへその応答を返さない。
    return distinguishUserAgent(NextResponse.next());
  }

  const url = request.nextUrl.clone();
  url.pathname = CRAWLER_PATH;
  const response = NextResponse.rewrite(url);
  // 同じ URL で中身が変わるので、共有キャッシュに入れない
  response.headers.set("Cache-Control", "private, no-store");
  return distinguishUserAgent(response);
}

function handleOwnerQuery(request: NextRequest): NextResponse | null {
  const ownerClear = request.nextUrl.searchParams.get(OWNER_CLEAR_QUERY_PARAM);
  const ownerParam = request.nextUrl.searchParams.get("owner");
  if (ownerClear === null && ownerParam === null) return null;

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.searchParams.delete(OWNER_CLEAR_QUERY_PARAM);
  redirectUrl.searchParams.delete("owner");
  const response = NextResponse.redirect(redirectUrl);
  const secure = request.nextUrl.protocol === "https:";

  if (ownerClear === OWNER_CLEAR_QUERY_VALUE) {
    clearOwnerCookies(response, secure);
    return response;
  }

  if (ownerParam !== null && resolveOwnerTokenMatch(ownerParam, process.env.OWNER_TOKEN)) {
    setOwnerCookies(response, secure);
  }

  return response;
}

function setOwnerCookies(response: NextResponse, secure: boolean): void {
  const options = ownerCookieOptions(secure);
  response.cookies.set(OWNER_COOKIE_NAME, OWNER_COOKIE_VALUE, { ...options, httpOnly: true });
  response.cookies.set(OWNER_CLIENT_COOKIE_NAME, OWNER_COOKIE_VALUE, {
    ...options,
    httpOnly: false,
  });
}

function clearOwnerCookies(response: NextResponse, secure: boolean): void {
  const options = clearOwnerCookieOptions(secure);
  response.cookies.set(OWNER_COOKIE_NAME, "", { ...options, httpOnly: true });
  response.cookies.set(OWNER_CLIENT_COOKIE_NAME, "", { ...options, httpOnly: false });
}

/**
 * middleware の Vary はページ側の Vary を上書きする。
 * 静的な `/` が付けていた Next.js の値を残し、User-Agent をキャッシュキーに加える。
 */
const NEXT_VARY = [
  "rsc",
  "next-router-state-tree",
  "next-router-prefetch",
  "next-router-segment-prefetch",
];

function distinguishUserAgent(response: NextResponse): NextResponse {
  const parts = new Set<string>(NEXT_VARY);
  for (const part of (response.headers.get("Vary") ?? "").split(",")) {
    const trimmed = part.trim();
    if (trimmed) parts.add(trimmed);
  }
  parts.add("User-Agent");
  response.headers.set("Vary", [...parts].join(", "));
  return response;
}

// `/` だけで動かす（静的ファイル・_next・データの JSON には動かさない）
export const config = {
  matcher: ["/"],
};
