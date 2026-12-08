import { encodeXML } from "entities";
import { addDays, formatDayHeading, parseDateKey, toTokyoIso } from "@/lib/dates";
import {
  PROMO_VARIANTS,
  saturdayPostWeek,
  selectPromoEvents,
  type PromoVariantId,
} from "@/lib/promo-selection";
import { siteTitle, siteUrl } from "@/lib/site-metadata";
import type { Event } from "@/lib/types";
import { weekDates } from "@/lib/week";

/** remotion/README.md の「日曜朝の投稿（例: 2026-12-13 8:00）」に合わせた日本時間。 */
export const WEEKLY_FEED_POST_JST = { hour: 8, minute: 0 } as const;

/** 公開週の日曜より前の土曜 8:00（JST）。週次 X 投稿と同じ週の案内が始まる目安。 */
export function weeklyFeedPublishInstant(weekStart: string): string {
  const saturday = addDays(weekStart, -1);
  const { hour, minute } = WEEKLY_FEED_POST_JST;
  return toTokyoIso(
    saturday,
    `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
  );
}

export function isWeeklyFeedWeekPublished(weekStart: string, now: Date): boolean {
  return now.getTime() >= Date.parse(weeklyFeedPublishInstant(weekStart));
}

/** フィードタイトル用の短い週表示（例: 12/13〜19）。 */
export function formatFeedWeekRange(week: readonly string[]): string {
  const first = parseDateKey(week[0] ?? "");
  const last = parseDateKey(week.at(-1) ?? "");
  if (!first || !last) return "";
  const head = `${first.month}/${first.day}`;
  if (first.month === last.month) return `${head}〜${last.day}`;
  return `${head}〜${last.month}/${last.day}`;
}

const FEED_WEEK_HISTORY = 12;

export type WeeklyFeedItem = {
  weekStart: string;
  title: string;
  link: string;
  guid: string;
  pubDate: string;
  descriptionHtml: string;
};

function promoVariant(id: PromoVariantId) {
  const variant = PROMO_VARIANTS.find((entry) => entry.id === id);
  if (!variant) throw new Error(`不明なフィード種別です: ${id}`);
  return variant;
}

function tecWeekUrl(weekStart: string, variantId: PromoVariantId, keyword: string): string {
  const url = new URL("/", siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`);
  url.searchParams.set("view", "week");
  url.searchParams.set("keyword", keyword);
  url.searchParams.set("date", weekStart);
  url.searchParams.set("utm_source", "rss");
  url.searchParams.set("utm_medium", "feed");
  url.searchParams.set("utm_content", variantId);
  return url.href;
}

function formatRfc822(iso: string): string {
  return new Date(iso).toUTCString();
}

function eventListHtml(events: readonly Event[]): string {
  if (events.length === 0) {
    return "<p>該当するイベントはありませんでした。</p>";
  }
  const items = events
    .map((event) => {
      const label = encodeXML(event.title);
      const date = encodeXML(formatDayHeading(event.date));
      const url = encodeXML(event.url);
      return `<li>${date} <a href="${url}">${label}</a></li>`;
    })
    .join("\n");
  return `<ul>\n${items}\n</ul>`;
}

export function buildWeeklyFeedItem(
  week: readonly string[],
  events: readonly Event[],
  variantId: PromoVariantId
): WeeklyFeedItem {
  const variant = promoVariant(variantId);
  const weekStart = week[0] ?? "";
  const matched = selectPromoEvents(events, week, variant.keyword);
  const range = formatFeedWeekRange(week);
  const title = `今週の${variant.headline}（${range}）${matched.length}件`;
  const link = tecWeekUrl(weekStart, variantId, variant.keyword);
  const guid = `${siteUrl}/feed/weekly-${variantId}.xml#${weekStart}`;
  const pubDate = formatRfc822(weeklyFeedPublishInstant(weekStart));
  const allLink = encodeXML(link);
  const descriptionHtml = `${eventListHtml(matched)}\n<p><a href="${allLink}">全件はこちら</a></p>`;

  return { weekStart, title, link, guid, pubDate, descriptionHtml };
}

/** 公開済みの週だけ、古い順に並べる。 */
export function collectPublishedWeekStarts(today: string, now: Date): string[] {
  const postWeekStart = saturdayPostWeek(today)[0] ?? today;
  let latest = postWeekStart;
  if (!isWeeklyFeedWeekPublished(latest, now)) {
    latest = addDays(latest, -7);
  }

  const starts: string[] = [];
  for (let index = 0; index < FEED_WEEK_HISTORY; index += 1) {
    const weekStart = addDays(latest, -7 * index);
    if (!isWeeklyFeedWeekPublished(weekStart, now)) break;
    starts.push(weekStart);
  }

  return starts.reverse();
}

export function buildWeeklyFeedItems(
  events: readonly Event[],
  variantId: PromoVariantId,
  today: string,
  now: Date
): WeeklyFeedItem[] {
  return collectPublishedWeekStarts(today, now).map((weekStart) =>
    buildWeeklyFeedItem(weekDates(weekStart), events, variantId)
  );
}

export function renderWeeklyRss20(
  variantId: PromoVariantId,
  items: readonly WeeklyFeedItem[]
): string {
  const variant = promoVariant(variantId);
  const feedPath = `/feed/weekly-${variantId}.xml`;
  const feedUrl = new URL(feedPath, siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`).href;
  const channelTitle = `${siteTitle}：今週の${variant.headline}`;
  const channelDescription = `東京近郊 connpass の${variant.headline}イベントを、週単位でまとめます。`;

  const itemXml = items
    .map((item) => {
      return `    <item>
      <title>${encodeXML(item.title)}</title>
      <link>${encodeXML(item.link)}</link>
      <guid isPermaLink="false">${encodeXML(item.guid)}</guid>
      <pubDate>${encodeXML(item.pubDate)}</pubDate>
      <description><![CDATA[${item.descriptionHtml}]]></description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${encodeXML(channelTitle)}</title>
    <link>${encodeXML(feedUrl)}</link>
    <description>${encodeXML(channelDescription)}</description>
    <language>ja</language>
    <lastBuildDate>${encodeXML(formatRfc822(new Date().toISOString()))}</lastBuildDate>
${itemXml}
  </channel>
</rss>
`;
}

export const WEEKLY_FEED_CACHE_CONTROL = "public, max-age=300, s-maxage=300";
