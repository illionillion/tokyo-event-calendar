import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isOwnerFromCookies } from "@/lib/analytics-owner";
import {
  getAnalyticsDataset,
  normalizePagePath,
  sanitizeAnalyticsField,
  writeConnpassClick,
} from "@/lib/analytics-store";

const EVENT_ID_PATTERN = /^\d{1,12}$/;

type ClickBody = {
  eventId?: string;
  pagePath?: string;
  eventUrl?: string;
};

export async function POST(request: Request) {
  const cookieStore = await cookies();
  if (isOwnerFromCookies(cookieStore)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: ClickBody;
  try {
    body = (await request.json()) as ClickBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const eventId = sanitizeAnalyticsField(body.eventId ?? "", 32);
  if (!EVENT_ID_PATTERN.test(eventId)) {
    return NextResponse.json({ error: "invalid_event_id" }, { status: 400 });
  }

  const eventUrl = sanitizeAnalyticsField(body.eventUrl ?? "", 512);
  if (!eventUrl.includes("connpass.com")) {
    return NextResponse.json({ error: "invalid_event_url" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const dataset = getAnalyticsDataset(env as AnalyticsBindings);
  if (!dataset) {
    return NextResponse.json({ error: "analytics_unavailable" }, { status: 503 });
  }

  writeConnpassClick(dataset, {
    eventId,
    pagePath: normalizePagePath(body.pagePath ?? "/"),
    eventUrl,
  });

  return new NextResponse(null, { status: 204 });
}
