import { encodeXML } from "entities";
import { addDays, formatDayHeading, parseDateKey, toTokyoIso } from "@/lib/dates";
import { isPastEndedRetention } from "@/lib/event-retention";
import {
  PROMO_VARIANTS,
  saturdayPostWeek,
  selectPromoEvents,
  type PromoVariantId,
} from "@/lib/promo-selection";
import { siteTitle, siteUrl } from "@/lib/site-metadata";
import type { Event } from "@/lib/types";
import { weekDates } from "@/lib/week";

/**
 * 週次 X 投稿に合わせたフィード公開時刻（JST）。
 * 通常は土曜投稿（README / remotion/README）。日曜 8:00 は 2026-12-13 など試験回のみで、
 * 既定は案内週の weekStart（日曜）の 1 日前・8:00。
 */
export const WEEKLY_FEED_PUBLISH_AT = {
  daysBeforeWeekStart: 1,
  hourJst: 8,
  minuteJst: 0,
} as const;

/** 案内週 weekStart から `WEEKLY_FEED_PUBLISH_AT` だけずらした公開日時（ISO、JST）。 */
export function weeklyFeedPublishInstant(weekStart: string): string {
  const publishDay = addDays(weekStart, -WEEKLY_FEED_PUBLISH_AT.daysBeforeWeekStart);
  const { hourJst, minuteJst } = WEEKLY_FEED_PUBLISH_AT;
  return toTokyoIso(
    publishDay,
    `${String(hourJst).padStart(2, "0")}:${String(minuteJst).padStart(2, "0")}`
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

/**
 * 案内週の日曜（weekStart）の終了を、その日 23:59 JST とみなした仮想イベントに保持判定を当てる。
 * 日曜分が保持対象外なら、同じ週の後半だけ残って件数が縮むのを避けるため、その週は載せない。
 */
export function isWeeklyFeedWeekDroppedByRetention(weekStart: string, now: Date): boolean {
  return isPastEndedRetention(
    {
      ended_at: toTokyoIso(weekStart, "23:59"),
      started_at: toTokyoIso(weekStart, "12:00"),
    },
    now
  );
}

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

function siteHomeUrl(): string {
  return siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
}

function weeklyFeedUrl(variantId: PromoVariantId): string {
  return new URL(`feed/weekly-${variantId}.xml`, siteHomeUrl()).href;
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
  const variant = promoVariant(variantId);
  return collectPublishedWeekStarts(today, now)
    .filter((weekStart) => !isWeeklyFeedWeekDroppedByRetention(weekStart, now))
    .filter(
      (weekStart) => selectPromoEvents(events, weekDates(weekStart), variant.keyword).length > 0
    )
    .map((weekStart) => buildWeeklyFeedItem(weekDates(weekStart), events, variantId));
}

export function renderWeeklyRss20(
  variantId: PromoVariantId,
  items: readonly WeeklyFeedItem[]
): string {
  const variant = promoVariant(variantId);
  const channelTitle = `${siteTitle}：今週の${variant.headline}`;
  const channelDescription = `東京近郊 connpass の${variant.headline}イベントを、週単位でまとめます。`;
  const homeUrl = siteHomeUrl();
  const selfUrl = weeklyFeedUrl(variantId);

  const itemXml = items
    .map((item) => {
      return `    <item>
      <title>${encodeXML(item.title)}</title>
      <link>${encodeXML(item.link)}</link>
      <guid isPermaLink="false">${encodeXML(item.guid)}</guid>
      <pubDate>${encodeXML(item.pubDate)}</pubDate>
      <description>${encodeXML(item.descriptionHtml)}</description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${encodeXML(channelTitle)}</title>
    <link>${encodeXML(homeUrl)}</link>
    <atom:link href="${encodeXML(selfUrl)}" rel="self" type="application/rss+xml" />
    <description>${encodeXML(channelDescription)}</description>
    <language>ja</language>
    <lastBuildDate>${encodeXML(formatRfc822(new Date().toISOString()))}</lastBuildDate>
${itemXml}
  </channel>
</rss>
`;
}
