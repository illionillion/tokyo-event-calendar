"use client";

import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { recordUtmLandingIfNeeded, shouldLoadCloudflareWebAnalytics } from "@/lib/analytics-client";

const CF_BEACON_TOKEN = "c1e9ef71571840cfaad7ea502f5cee48";

function subscribeToOwnerCookie() {
  return () => {};
}

/**
 * 自前計測（UTM・connpass クリック）と Cloudflare Web Analytics。
 * オーナー Cookie があるブラウザではどちらも動かさない。
 */
export function SiteAnalytics() {
  const loadWebAnalytics = useSyncExternalStore(
    subscribeToOwnerCookie,
    shouldLoadCloudflareWebAnalytics,
    () => false
  );

  useEffect(() => {
    recordUtmLandingIfNeeded();
  }, []);

  return loadWebAnalytics ? (
    <Script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={`{"token": "${CF_BEACON_TOKEN}"}`}
    />
  ) : null;
}
