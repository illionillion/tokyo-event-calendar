import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isOwnerFromCookies } from "@/lib/analytics-owner";
import {
  getAnalyticsDataset,
  normalizePagePath,
  sanitizeAnalyticsField,
  writeUtmLanding,
} from "@/lib/analytics-store";

type UtmBody = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  path?: string;
};

export async function POST(request: Request) {
  const cookieStore = await cookies();
  if (isOwnerFromCookies(cookieStore)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: UtmBody;
  try {
    body = (await request.json()) as UtmBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const source = sanitizeAnalyticsField(body.source ?? "");
  if (!source) {
    return NextResponse.json({ error: "utm_source_required" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const dataset = getAnalyticsDataset(env as AnalyticsBindings);
  if (!dataset) {
    return NextResponse.json({ error: "analytics_unavailable" }, { status: 503 });
  }

  writeUtmLanding(dataset, {
    source,
    medium: sanitizeAnalyticsField(body.medium ?? ""),
    campaign: sanitizeAnalyticsField(body.campaign ?? ""),
    content: sanitizeAnalyticsField(body.content ?? ""),
    path: normalizePagePath(body.path ?? "/"),
  });

  return new NextResponse(null, { status: 204 });
}
