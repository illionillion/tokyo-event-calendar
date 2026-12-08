export const ANALYTICS_BINDING_NAME = "ANALYTICS";
export const ANALYTICS_DATASET_NAME = "tokyo_event_calendar";

export const ANALYTICS_KIND_UTM = "utm_land";
export const ANALYTICS_KIND_CLICK = "connpass_click";

const MAX_FIELD_LENGTH = 240;

export type UtmLandingPayload = {
  source: string;
  medium: string;
  campaign: string;
  content: string;
  path: string;
};

export type ConnpassClickPayload = {
  eventId: string;
  pagePath: string;
  eventUrl: string;
};

export function sanitizeAnalyticsField(value: string, maxLength = MAX_FIELD_LENGTH): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, maxLength);
}

export function normalizePagePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return "/";
  try {
    const url = trimmed.startsWith("http") ? new URL(trimmed) : new URL(trimmed, "https://example.local");
    return url.pathname || "/";
  } catch {
    return sanitizeAnalyticsField(trimmed.startsWith("/") ? trimmed : `/${trimmed}`);
  }
}

export function connpassUrlLabel(eventUrl: string): string {
  try {
    const url = new URL(eventUrl);
    if (!url.hostname.includes("connpass.com")) return "";
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "";
  }
}

export function writeUtmLanding(
  dataset: AnalyticsEngineDataset,
  payload: UtmLandingPayload
): void {
  dataset.writeDataPoint({
    blobs: [
      ANALYTICS_KIND_UTM,
      payload.source,
      payload.medium,
      payload.campaign,
      payload.content,
      payload.path,
    ],
    doubles: [],
    indexes: [payload.campaign || payload.source || "unknown"],
  });
}

export function writeConnpassClick(
  dataset: AnalyticsEngineDataset,
  payload: ConnpassClickPayload
): void {
  const eventRef = connpassUrlLabel(payload.eventUrl) || payload.eventId;
  dataset.writeDataPoint({
    blobs: [
      ANALYTICS_KIND_CLICK,
      payload.eventId,
      payload.pagePath,
      eventRef,
    ],
    doubles: [],
    indexes: [payload.eventId],
  });
}

export function getAnalyticsDataset(env: AnalyticsBindings): AnalyticsEngineDataset | null {
  const dataset = env.ANALYTICS;
  if (!dataset || typeof dataset.writeDataPoint !== "function") return null;
  return dataset;
}