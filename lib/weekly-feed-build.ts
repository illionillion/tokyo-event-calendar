import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { todayKey } from "@/lib/dates";
import type { PromoVariantId } from "@/lib/promo-selection";
import type { Event } from "@/lib/types";
import { buildWeeklyFeedItems, renderWeeklyRss20 } from "@/lib/weekly-feed";

export const WEEKLY_FEED_LT_PATH = "/feed/weekly-lt.xml";
export const WEEKLY_FEED_MOKUMOKU_PATH = "/feed/weekly-mokumoku.xml";

const FEED_VARIANTS: PromoVariantId[] = ["lt", "mokumoku"];

export function weeklyFeedOutputPath(publicDir: string, variantId: PromoVariantId): string {
  return path.join(publicDir, "feed", `weekly-${variantId}.xml`);
}

/** `public/feed/weekly-{lt,mokumoku}.xml` を書き出す。 */
export async function writeWeeklyFeedFiles(
  publicDir: string,
  events: readonly Event[],
  now: Date
): Promise<void> {
  const feedDir = path.join(publicDir, "feed");
  await mkdir(feedDir, { recursive: true });
  const today = todayKey(now);

  for (const variantId of FEED_VARIANTS) {
    const items = buildWeeklyFeedItems(events, variantId, today, now);
    const xml = renderWeeklyRss20(variantId, items);
    await writeFile(weeklyFeedOutputPath(publicDir, variantId), xml, "utf8");
  }
}
