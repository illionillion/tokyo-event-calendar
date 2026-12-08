import path from "node:path";
import { readAssetJson } from "@/lib/asset-json";
import { dayDataPath } from "@/lib/event-data";
import { collectPublishedWeekStarts } from "@/lib/weekly-feed";
import type { Event } from "@/lib/types";
import { weekDates } from "@/lib/week";

const dayFile = (date: string) => path.join(process.cwd(), "public", dayDataPath(date).slice(1));

/**
 * Workers Free の 1 リクエストあたりサブリクエスト上限（50）に余裕を残す。
 * 日別 JSON 1 回 = サブリクエスト 1 回（index は読まない）。
 */
export const FEED_ASSET_SUBREQUEST_BUDGET = 42;

/** フィードに載せる週の日付（日曜〜土曜）を重複なく並べる。 */
export function feedWeekDates(weekStarts: readonly string[]): string[] {
  const dates = new Set<string>();
  for (const weekStart of weekStarts) {
    for (const day of weekDates(weekStart)) dates.add(day);
  }
  return [...dates].sort();
}

async function loadEventsForDatesSequential(dates: readonly string[]): Promise<Event[]> {
  if (dates.length > FEED_ASSET_SUBREQUEST_BUDGET) {
    throw new Error(
      `フィード用の日別 JSON が多すぎます（${dates.length} 日、上限 ${FEED_ASSET_SUBREQUEST_BUDGET}）`
    );
  }

  const events: Event[] = [];
  for (const date of dates) {
    const dayEvents = await readAssetJson<Event[]>(dayDataPath(date), dayFile(date));
    events.push(...dayEvents);
  }
  return events;
}

/** 公開済みの週に必要な日だけ、順に ASSETS から読む（並列にしない）。 */
export async function loadFeedEvents(today: string, now: Date): Promise<Event[]> {
  const weekStarts = collectPublishedWeekStarts(today, now);
  return loadEventsForDatesSequential(feedWeekDates(weekStarts));
}

/** テスト用: この週範囲なら ASSETS.fetch を何回呼ぶか。 */
export function countFeedAssetFetches(today: string, now: Date): number {
  const weekStarts = collectPublishedWeekStarts(today, now);
  return feedWeekDates(weekStarts).length;
}
