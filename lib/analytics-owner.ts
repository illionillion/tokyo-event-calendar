/** HttpOnly。API 側のオーナー判定に使う（値は合言葉ではなくフラグのみ）。 */
export const OWNER_COOKIE_NAME = "tec_owner";
/** クライアントが Web Analytics / 計測を止めるためのフラグ（値は `1` のみ）。 */
export const OWNER_CLIENT_COOKIE_NAME = "tec_owner_client";
export const OWNER_COOKIE_VALUE = "1";
/** 解除用クエリ `?owner_clear=1` のパラメータ名。 */
export const OWNER_CLEAR_QUERY_PARAM = "owner_clear";
/** 解除用クエリの値（合言葉 "clear" との衝突を避ける）。 */
export const OWNER_CLEAR_QUERY_VALUE = "1";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function timingSafeEqual(expected: string, actual: string): boolean {
  if (expected.length !== actual.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return mismatch === 0;
}

export function isOwnerCookieValue(value: string | undefined): boolean {
  return value === OWNER_COOKIE_VALUE;
}

export function readOwnerFromCookieHeader(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName?.trim() === OWNER_COOKIE_NAME) {
      return isOwnerCookieValue(rest.join("=").trim());
    }
  }
  return false;
}

type CookieStore = {
  get(name: string): { value: string } | undefined;
};

export function isOwnerFromCookies(cookies: CookieStore): boolean {
  return isOwnerCookieValue(cookies.get(OWNER_COOKIE_NAME)?.value);
}

export function ownerCookieOptions(secure: boolean) {
  return {
    path: "/",
    sameSite: "lax" as const,
    secure,
    maxAge: ONE_YEAR_SECONDS,
  };
}

export function clearOwnerCookieOptions(secure: boolean) {
  return {
    path: "/",
    sameSite: "lax" as const,
    secure,
    maxAge: 0,
  };
}

export function resolveOwnerTokenMatch(
  ownerQuery: string,
  configuredToken: string | undefined
): boolean {
  if (!configuredToken) return false;
  return timingSafeEqual(configuredToken, ownerQuery);
}
