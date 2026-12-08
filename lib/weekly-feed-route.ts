import { todayKey } from "@/lib/dates";
import { loadFeedEvents } from "@/lib/static-events";
import { type PromoVariantId } from "@/lib/promo-selection";
import {
  buildWeeklyFeedItems,
  renderWeeklyRss20,
  WEEKLY_FEED_CACHE_CONTROL,
} from "@/lib/weekly-feed";

export async function weeklyFeedResponse(variantId: PromoVariantId): Promise<Response> {
  const now = new Date();
  const today = todayKey(now);
  try {
    const events = await loadFeedEvents(today, now);
    const items = buildWeeklyFeedItems(events, variantId, today, now);
    const body = renderWeeklyRss20(variantId, items);

    return new Response(body, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": WEEKLY_FEED_CACHE_CONTROL,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("weekly feed generation failed", { variant: variantId, message });
    return new Response("", { status: 500 });
  }
}
