"use client";

import { OWNER_CLIENT_COOKIE_NAME, OWNER_COOKIE_VALUE } from "@/lib/analytics-owner";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

function readClientOwnerFlag(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => {
      const [name, ...rest] = part.trim().split("=");
      return name === OWNER_CLIENT_COOKIE_NAME && rest.join("=").trim() === OWNER_COOKIE_VALUE;
    });
}

function sendJsonBeacon(path: string, body: Record<string, string>): void {
  if (typeof navigator === "undefined" || !navigator.sendBeacon) return;
  const payload = JSON.stringify(body);
  const blob = new Blob([payload], { type: "application/json" });
  navigator.sendBeacon(path, blob);
}

/** UTM 付き着地を 1 回だけ記録し、URL から UTM を除く。 */
export function recordUtmLandingIfNeeded(): void {
  if (readClientOwnerFlag()) return;
  const params = new URLSearchParams(window.location.search);
  const source = params.get("utm_source");
  if (!source) return;

  const body = {
    source,
    medium: params.get("utm_medium") ?? "",
    campaign: params.get("utm_campaign") ?? "",
    content: params.get("utm_content") ?? "",
    path: window.location.pathname || "/",
  };
  sendJsonBeacon("/api/analytics/utm", body);

  for (const key of UTM_KEYS) params.delete(key);
  const nextSearch = params.toString();
  const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}

export function trackConnpassClick(eventId: string, eventUrl: string): void {
  if (readClientOwnerFlag()) return;
  sendJsonBeacon("/api/analytics/click", {
    eventId,
    eventUrl,
    pagePath: window.location.pathname,
  });
}

export function shouldLoadCloudflareWebAnalytics(): boolean {
  return !readClientOwnerFlag();
}