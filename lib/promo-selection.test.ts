import { describe, expect, it } from "vitest";
import { formatWeekRange, weekDates } from "@/lib/week";
import {
  PROMO_AB_WEEKS,
  PROMO_EVENT_CAP,
  PROMO_LONG_EVENT_CAP,
  PROMO_LONG_MAX_SECONDS,
  PROMO_VARIANTS,
  promoAbTrial,
  promoAbVariant,
  promoDurationSeconds,
  promoPlaceLabel,
  promoTimeLabel,
  saturdayPostWeek,
  takePromoEvents,
} from "@/lib/promo-selection";
import type { Event } from "@/lib/types";

function event(overrides: Partial<Event> = {}): Event {
  return {
    id: "1",
    title: "React LT Night",
    catch: null,
    description: null,
    date: "2026-11-09",
    start: "19:00",
    end: "21:00",
    startedAt: "2026-11-09T19:00:00+09:00",
    endedAt: "2026-11-09T21:00:00+09:00",
    format: "offline",
    area: "渋谷区",
    venueName: "渋谷ヒカリエ",
    address: "東京都渋谷区渋谷2-21-1",
    tags: [],
    imageUrl: null,
    accepted: 10,
    limit: 20,
    url: "https://connpass.com/event/1/",
    cancelled: false,
    ...overrides,
  };
}

const week = weekDates("2026-11-08");

describe("土曜投稿の週", () => {
  it("土曜の翌日からの日曜〜土曜を、サイトの週表示と同じ範囲で返す", () => {
    expect(saturdayPostWeek("2026-10-24")).toEqual(weekDates("2026-10-25"));
    expect(formatWeekRange(saturdayPostWeek("2026-10-24"))).toBe("2026年10月25日〜31日");
    expect(saturdayPostWeek("2026-10-31")).toEqual(weekDates("2026-11-01"));
    expect(saturdayPostWeek("2026-11-04")).toEqual(weekDates("2026-11-08"));
    expect(saturdayPostWeek("2026-11-09")).toEqual(weekDates("2026-11-15"));
  });

  it("日曜はその日からの週。日曜朝の投稿を当日に再生成しても週がずれない", () => {
    expect(saturdayPostWeek("2026-11-08")).toEqual(weekDates("2026-11-08"));
    // 12/13（日）8:00 の投稿。前日（土）と当日（日）4:00 の再生成が同じ 12/13〜19 を書く
    expect(saturdayPostWeek("2026-12-12")[0]).toBe("2026-12-13");
    expect(saturdayPostWeek("2026-12-13")[0]).toBe("2026-12-13");
    expect(saturdayPostWeek("2026-12-13").at(-1)).toBe("2026-12-19");
    expect(saturdayPostWeek("2026-12-14")[0]).toBe("2026-12-20");
  });

  it("日付が不正なら投げないで済ませない", () => {
    expect(() => saturdayPostWeek("2026-11-31")).toThrow(/不正な日付/);
  });
});

describe("紹介動画の絞り込み", () => {
  it("週次投稿と同じ語だけを使い、発表や作業会は足さない", () => {
    expect(PROMO_VARIANTS.map((variant) => variant.keyword)).toEqual(["LT", "もくもく"]);
    expect(
      PROMO_VARIANTS.flatMap((variant) => variant.outputs.map((output) => output.fileName))
    ).toEqual([
      "week-lt.mp4",
      "week-lt-landscape.mp4",
      "week-mokumoku.mp4",
      "week-mokumoku-landscape.mp4",
    ]);
  });

  it("サイトの keyword と同じ部分一致で、日付と開始時刻の順に最大 10 件", () => {
    const events = [
      event({
        id: "late",
        date: "2026-11-10",
        start: "10:00",
        startedAt: "2026-11-10T10:00:00+09:00",
      }),
      event({
        id: "desc",
        title: "勉強会",
        description: "default の設定を話す",
        date: "2026-11-09",
        start: "12:00",
        startedAt: "2026-11-09T12:00:00+09:00",
      }),
      event({ id: "early", start: "09:00", startedAt: "2026-11-09T09:00:00+09:00" }),
      event({
        id: "cancelled",
        title: "中止の LT",
        cancelled: true,
        start: "18:00",
        startedAt: "2026-11-09T18:00:00+09:00",
      }),
      event({ id: "outside", date: "2026-11-16", title: "翌週の LT" }),
      event({ id: "moku", title: "もくもく会" }),
      event({
        id: "tag",
        title: "作業会",
        tags: ["もくもく会"],
        start: "13:00",
        startedAt: "2026-11-09T13:00:00+09:00",
      }),
    ];

    const lt = takePromoEvents(events, week, "LT");
    expect(lt.matched.map((item) => item.id)).toEqual(["early", "desc", "late"]);
    expect(lt.shown).toHaveLength(3);

    const moku = takePromoEvents(events, week, "もくもく");
    expect(moku.matched.map((item) => item.id)).toEqual(["tag", "moku"]);
    expect(
      takePromoEvents([event({ title: "作業会だけ" })], week, "もくもく").matched
    ).toHaveLength(0);
  });

  it("中止は動画から除き、開催予定のイベントは残す", () => {
    const events = [
      event({ id: "held", title: "朝の LT" }),
      event({ id: "cancelled", title: "【中止】夜の LT", cancelled: true }),
    ];
    expect(takePromoEvents(events, week, "LT").matched.map((item) => item.id)).toEqual(["held"]);
  });

  it("11 件目以降は動画に載せず、尺は 30 秒を超えない", () => {
    const events = Array.from({ length: 12 }, (_, index) =>
      event({
        id: String(index),
        title: `LT ${index}`,
        start: "19:00",
        startedAt: `2026-11-09T19:00:${String(index).padStart(2, "0")}+09:00`,
      })
    );
    const { matched, shown } = takePromoEvents(events, week, "LT");
    expect(matched).toHaveLength(12);
    expect(shown).toHaveLength(PROMO_EVENT_CAP);
    expect(shown[0]?.id).toBe("0");
    expect(promoDurationSeconds(PROMO_EVENT_CAP)).toBeLessThanOrEqual(30);
    expect(promoDurationSeconds(0)).toBeLessThanOrEqual(30);
  });

  it("場所は区と会場、オンラインは会場名を足さない", () => {
    expect(promoPlaceLabel(event())).toBe("渋谷区 · 渋谷ヒカリエ");
    expect(promoPlaceLabel(event({ format: "online", area: "", venueName: "Zoom" }))).toBe(
      "オンライン"
    );
    expect(promoTimeLabel(event())).toBe("19:00–21:00");
    expect(promoTimeLabel(event({ end: "19:00" }))).toBe("19:00");
  });
});

describe("A/B テストの variant", () => {
  it("投稿週の日曜で一覧を引く。一覧の最初と最後の週も含む", () => {
    expect(promoAbVariant("2026-12-06")).toBe("A");
    expect(promoAbVariant("2026-12-13")).toBe("B");
    expect(promoAbVariant("2026-12-20")).toBe("A");
    expect(promoAbVariant("2026-12-27")).toBe("B");
    expect(promoAbVariant("2027-01-31")).toBe("A");
    expect(promoAbVariant("2027-02-07")).toBe("B");
    for (const weekStart of PROMO_AB_WEEKS.A) expect(promoAbVariant(weekStart)).toBe("A");
    for (const weekStart of PROMO_AB_WEEKS.B) expect(promoAbVariant(weekStart)).toBe("B");
  });

  it("一覧にない週は A。偶奇では決めない", () => {
    expect(promoAbVariant("2026-11-29")).toBe("A");
    expect(promoAbVariant("2027-02-14")).toBe("A");
    expect(promoAbVariant("2027-02-21")).toBe("A");
    // 一覧の週でも日曜以外の日付は当たらない
    expect(promoAbVariant("2026-12-14")).toBe("A");
  });

  it("trial は 12/6 と 12/13 の週だけ", () => {
    expect(promoAbTrial("2026-12-06")).toBe(true);
    expect(promoAbTrial("2026-12-13")).toBe(true);
    expect(promoAbTrial("2026-12-20")).toBe(false);
    expect(promoAbTrial("2026-12-27")).toBe(false);
    expect(promoAbTrial("2026-11-29")).toBe(false);
  });

  it("variant を渡さなければ week[0] で決まる", () => {
    const abWeek = weekDates("2026-12-13");
    const events = Array.from({ length: 12 }, (_, index) =>
      event({
        id: String(index),
        title: `LT ${index}`,
        date: "2026-12-14",
        startedAt: `2026-12-14T19:00:${String(index).padStart(2, "0")}+09:00`,
      })
    );
    const result = takePromoEvents(events, abWeek, "LT");
    expect(result.variant).toBe("B");
    expect(result.shown).toHaveLength(12);
    expect(takePromoEvents(events, weekDates("2026-12-06"), "LT").variant).toBe("A");
  });
});

/** 2026-11-08（日）〜11-14（土）の `day` 日目（0 が日曜）に置くイベント。 */
function dayEvent(day: number, index: number, overrides: Partial<Event> = {}): Event {
  const date = week[day] ?? "";
  const minute = String(index).padStart(2, "0");
  return event({
    id: `d${day}-${index}`,
    title: `LT ${day}-${minute}`,
    date,
    start: `19:${minute}`,
    startedAt: `${date}T19:${minute}:00+09:00`,
    ...overrides,
  });
}

describe("A（短い版）の拾い方", () => {
  it("前半の日に多くても、日曜→土曜の順に 1 件ずつ拾うので木〜土も入る", () => {
    const events = [
      ...Array.from({ length: 10 }, (_, index) => dayEvent(0, index)),
      ...Array.from({ length: 10 }, (_, index) => dayEvent(1, index)),
      dayEvent(4, 0),
      dayEvent(5, 0),
      dayEvent(6, 0),
    ];
    const { matched, shown } = takePromoEvents(events, week, "LT", "A");
    expect(matched).toHaveLength(23);
    expect(shown).toHaveLength(PROMO_EVENT_CAP);
    const days = shown.map((item) => item.date);
    expect(days).toContain(week[4]);
    expect(days).toContain(week[5]);
    expect(days).toContain(week[6]);
    // 日・月・木・金・土で 1 周（5 件）、あとは日・月の交互で日曜 4 件・月曜 3 件
    expect(days.filter((day) => day === week[0])).toHaveLength(4);
    expect(days.filter((day) => day === week[1])).toHaveLength(3);
    // 表示は compareEvents の順（日付→開始時刻）
    expect(shown.map((item) => item.startedAt)).toEqual(
      [...shown].map((item) => item.startedAt).sort()
    );
  });

  it("同じ日の中では定員の大きい順。定員なしは最後、同じ定員なら開始時刻順", () => {
    const otherDays = [0, 1, 2, 4, 5, 6].map((day) => dayEvent(day, 0, { limit: 5 }));
    const events = [
      ...otherDays,
      dayEvent(3, 1, { limit: null }),
      dayEvent(3, 2, { limit: 30 }),
      dayEvent(3, 3, { limit: 30 }),
      dayEvent(3, 4, { limit: 30 }),
      dayEvent(3, 5, { limit: 30 }),
      dayEvent(3, 9, { limit: 100 }),
    ];
    const { shown } = takePromoEvents(events, week, "LT", "A");
    expect(shown).toHaveLength(PROMO_EVENT_CAP);
    const ids = shown.map((item) => item.id);
    // 1 周目（7 件）で水曜は開始が遅くても定員 100。残り 3 件は定員 30 の開始が早い順
    expect(ids).toContain("d3-9");
    expect(ids).toEqual(expect.arrayContaining(["d3-2", "d3-3", "d3-4"]));
    // 同じ定員 30 でも開始が遅い方と、定員なし（開始は最も早い）は落ちる
    expect(ids).not.toContain("d3-5");
    expect(ids).not.toContain("d3-1");
    // 表示は compareEvents の順なので、水曜の定員 100（19:09）は最後
    expect(shown.filter((item) => item.date === week[3]).map((item) => item.id)).toEqual([
      "d3-2",
      "d3-3",
      "d3-4",
      "d3-9",
    ]);
  });

  it("上限以内なら全件をそのまま compareEvents 順で返す", () => {
    const events = [dayEvent(6, 0), dayEvent(0, 1, { limit: null }), dayEvent(3, 0)];
    expect(takePromoEvents(events, week, "LT", "A").shown.map((item) => item.id)).toEqual([
      "d0-1",
      "d3-0",
      "d6-0",
    ]);
  });
});

describe("B（長い版）", () => {
  it("尺 140 秒の上限は 67 件で、68 件目からは超える", () => {
    expect(PROMO_LONG_MAX_SECONDS).toBe(140);
    expect(PROMO_LONG_EVENT_CAP).toBe(67);
    expect(promoDurationSeconds(67)).toBeLessThanOrEqual(140);
    expect(promoDurationSeconds(68)).toBeGreaterThan(140);
  });

  it("全件を載せ、67 件を超えたら A と同じ拾い方で 67 件に削る", () => {
    const events = Array.from({ length: 7 * 12 }, (_, index) =>
      dayEvent(index % 7, Math.floor(index / 7))
    );
    const { matched, shown } = takePromoEvents(events, week, "LT", "B");
    expect(matched).toHaveLength(84);
    expect(shown).toHaveLength(67);
    // 9 周（63 件）+ 10 周目の日〜水（4 件）
    expect(shown.filter((item) => item.date === week[0])).toHaveLength(10);
    expect(shown.filter((item) => item.date === week[6])).toHaveLength(9);
    expect(shown.map((item) => item.startedAt)).toEqual(
      [...shown].map((item) => item.startedAt).sort()
    );
  });

  it("67 件以下なら全件", () => {
    const events = Array.from({ length: 30 }, (_, index) => dayEvent(index % 7, index));
    expect(takePromoEvents(events, week, "LT", "B").shown).toHaveLength(30);
  });
});
