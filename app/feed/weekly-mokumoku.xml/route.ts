import { todayKey } from "@/lib/dates";
import { loadAllEvents } from "@/lib/static-events";
import {
  buildWeeklyFeedItems,
  renderWeeklyRss20,
  WEEKLY_FEED_CACHE_CONTROL,
} from "@/lib/weekly-feed";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const now = new Date();
  const events = await loadAllEvents();
  const items = buildWeeklyFeedItems(events, "mokumoku", todayKey(now), now);
  const body = renderWeeklyRss20("mokumoku", items);

  return new Response(body, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": WEEKLY_FEED_CACHE_CONTROL,
    },
  });
}
