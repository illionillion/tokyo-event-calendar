import { describe, expect, it } from "vitest";
import { takePromoEvents } from "@/lib/promo-selection";
import type { Event } from "@/lib/types";
import { weekDates } from "@/lib/week";
import {
  buildWeeklyFeedItem,
  buildWeeklyFeedItems,
  collectPublishedWeekStarts,
  formatFeedWeekRange,
  isWeeklyFeedWeekDroppedByRetention,
  isWeeklyFeedWeekPublished,
  renderWeeklyRss20,
  weeklyFeedPublishInstant,
} from "@/lib/weekly-feed";

function event(overrides: Partial<Event> = {}): Event {
  return {
    id: "1",
    title: "React LT Night",
    catch: null,
    description: null,
    date: "2026-12-13",
    start: "19:00",
    end: "21:00",
    startedAt: "2026-12-13T19:00:00+09:00",
    endedAt: "2026-12-13T21:00:00+09:00",
    format: "offline",
    area: "渋谷区",
    venueName: "会場",
    address: "東京都",
    tags: [],
    imageUrl: null,
    accepted: 1,
    limit: 20,
    url: "https://connpass.com/event/1/",
    cancelled: false,
    ...overrides,
  };
}

describe("週次 RSS", () => {
  it("公開時刻は WEEKLY_FEED_PUBLISH_AT（既定: weekStart の 1 日前 8:00 JST）", () => {
    expect(weeklyFeedPublishInstant("2026-12-13")).toBe("2026-12-12T08:00:00+09:00");
  });

  it("土曜 8:00 前はその週を載せない", () => {
    expect(isWeeklyFeedWeekPublished("2026-12-13", new Date("2026-12-12T07:59:59+09:00"))).toBe(
      false
    );
    expect(isWeeklyFeedWeekPublished("2026-12-13", new Date("2026-12-12T08:00:00+09:00"))).toBe(
      true
    );
  });

  it("タイトル用の週表示は 12/13〜19 の形", () => {
    expect(formatFeedWeekRange(weekDates("2026-12-13"))).toBe("12/13〜19");
    expect(formatFeedWeekRange(weekDates("2026-11-29"))).toBe("11/29〜12/5");
  });

  it("選び方は selectPromoEvents と同じ件数・並び（A/B の上限は使わない）", () => {
    const week = weekDates("2026-12-13");
    const events = [
      event({ id: "a", title: "A LT" }),
      event({ id: "b", title: "B LT", date: "2026-12-14", startedAt: "2026-12-14T19:00:00+09:00" }),
      event({ id: "c", title: "もくもく", tags: ["もくもく"] }),
    ];
    const feedItem = buildWeeklyFeedItem(week, events, "lt");
    const { matched } = takePromoEvents(events, week, "LT", "B");
    expect(feedItem.title).toBe(`今週のLT（12/13〜19）${matched.length}件`);
    expect(feedItem.descriptionHtml).toContain("A LT");
    expect(feedItem.descriptionHtml).not.toContain("もくもく");
  });

  it("TEC へのリンクに UTM を付ける", () => {
    const item = buildWeeklyFeedItem(weekDates("2026-12-13"), [event()], "lt");
    expect(item.link).toContain("utm_source=rss");
    expect(item.link).toContain("utm_medium=feed");
    expect(item.link).toContain("utm_content=lt");
    expect(item.link).toContain("keyword=LT");
    expect(item.link).toContain("date=2026-12-13");

    const moku = buildWeeklyFeedItem(
      weekDates("2026-12-13"),
      [event({ title: "もくもく会" })],
      "mokumoku"
    );
    expect(moku.link).toContain("utm_content=mokumoku");
    expect(moku.link).toContain("keyword=%E3%82%82%E3%81%8F%E3%82%82%E3%81%8F");
  });

  it("guid は週ごとに固定", () => {
    const item = buildWeeklyFeedItem(weekDates("2026-12-13"), [], "lt");
    expect(item.guid).toBe(
      "https://tokyo-event-calendar.illionillion.workers.dev/feed/weekly-lt.xml#2026-12-13"
    );
  });

  it("XML の特殊文字をエスケープする", () => {
    const item = buildWeeklyFeedItem(
      weekDates("2026-12-13"),
      [event({ title: "A & B <LT>" })],
      "lt"
    );
    const xml = renderWeeklyRss20("lt", [item]);
    expect(xml).toContain("A &amp;amp; B &amp;lt;LT&amp;gt;");
    expect(xml).not.toMatch(/<description>[^<]*A & B <LT>/);
    expect(xml).not.toContain("<![CDATA[");
  });

  it("description の ]]> を CDATA ではなくエスケープで壊さない", () => {
    const item = buildWeeklyFeedItem(
      weekDates("2026-12-13"),
      [event({ title: "LT試験 ]]> 会", url: "https://connpass.com/event/9/" })],
      "lt"
    );
    const xml = renderWeeklyRss20("lt", [item]);
    expect(xml).not.toContain("<![CDATA[");
    expect(xml).not.toContain("]]></description>");
    expect(xml).toMatch(/]]&amp;gt;/);
    expect(xml).toContain("&lt;ul&gt;");
  });

  it("channel の link はサイト、atom:self はフィード URL", () => {
    const xml = renderWeeklyRss20("lt", []);
    expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
    expect(xml).toContain("<link>https://tokyo-event-calendar.illionillion.workers.dev/</link>");
    expect(xml).toContain(
      '<atom:link href="https://tokyo-event-calendar.illionillion.workers.dev/feed/weekly-lt.xml" rel="self" type="application/rss+xml" />'
    );
    expect(xml).not.toContain(
      "<link>https://tokyo-event-calendar.illionillion.workers.dev/feed/weekly-lt.xml</link>"
    );
  });

  it("未公開の今週は含めず、過去週は古い順に並べる", () => {
    const now = new Date("2026-12-11T12:00:00+09:00");
    const starts = collectPublishedWeekStarts("2026-12-11", now);
    expect(starts.at(-1)).toBe("2026-12-06");
    expect(starts).not.toContain("2026-12-13");

    const published = new Date("2026-12-13T09:00:00+09:00");
    const withCurrent = collectPublishedWeekStarts("2026-12-13", published);
    expect(withCurrent.at(-1)).toBe("2026-12-13");
    expect(withCurrent[0]! < withCurrent.at(-1)!);

    const items = buildWeeklyFeedItems(
      [
        event({ date: "2026-11-01", startedAt: "2026-11-01T19:00:00+09:00" }),
        event({ date: "2026-12-13", startedAt: "2026-12-13T19:00:00+09:00" }),
      ],
      "lt",
      "2026-12-13",
      published
    );
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items[0]!.weekStart < items.at(-1)!.weekStart);
  });

  it("該当0件の週はフィード項目にしない", () => {
    const published = new Date("2026-12-13T09:00:00+09:00");
    const week = weekDates("2026-12-13");
    const events = [event({ id: "m", title: "もくもく会", tags: ["もくもく"] })];

    const ltItems = buildWeeklyFeedItems(events, "lt", "2026-12-13", published);
    expect(ltItems.every((item) => item.weekStart !== week[0])).toBe(true);

    const mokuItems = buildWeeklyFeedItems(events, "mokumoku", "2026-12-13", published);
    expect(mokuItems.some((item) => item.weekStart === week[0])).toBe(true);
  });

  it("保存期間の境界より前の weekStart は週ごと落とす", () => {
    const now = new Date("2026-11-11T12:00:00+09:00");
    expect(isWeeklyFeedWeekDroppedByRetention("2026-08-10", now)).toBe(true);
    expect(isWeeklyFeedWeekDroppedByRetention("2026-08-17", now)).toBe(false);
  });

  it("保存期間内で公開済み・該当ありの週は載せる", () => {
    const now = new Date("2026-11-11T12:00:00+09:00");
    const events = [
      event({
        date: "2026-11-08",
        startedAt: "2026-11-08T19:00:00+09:00",
        endedAt: "2026-11-08T21:00:00+09:00",
        title: "Nov LT",
      }),
    ];
    const items = buildWeeklyFeedItems(events, "lt", "2026-11-11", now);
    expect(items.some((item) => item.weekStart === "2026-11-08")).toBe(true);
  });
});
