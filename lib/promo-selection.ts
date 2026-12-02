import { addDays, parseDateKey, weekdayIndex } from "@/lib/dates";
import { compareEvents, formatPlace, matchesKeyword } from "@/lib/filters";
import type { Event } from "@/lib/types";
import { weekDates } from "@/lib/week";

/**
 * A（短い版）の 1 本の動画に載せる上限。10 件 × 2 秒 + オープニング + エンディングで 30 秒以内。
 * 8〜12 の範囲で、尺の上限に収まる値。
 */
export const PROMO_EVENT_CAP = 10;

export const PROMO_FPS = 30;
export const PROMO_OPENING_FRAMES = 54;
export const PROMO_CARD_FRAMES = 60;
export const PROMO_EMPTY_FRAMES = 70;
export const PROMO_ENDING_FRAMES = 90;

export const PROMO_VARIANTS = [
  {
    id: "lt",
    keyword: "LT",
    headline: "LT",
    outputs: [
      { orientation: "vertical", compositionId: "WeeklyLt", fileName: "week-lt.mp4" },
      {
        orientation: "landscape",
        compositionId: "WeeklyLtLandscape",
        fileName: "week-lt-landscape.mp4",
      },
    ],
  },
  {
    id: "mokumoku",
    keyword: "もくもく",
    headline: "もくもく",
    outputs: [
      {
        orientation: "vertical",
        compositionId: "WeeklyMokumoku",
        fileName: "week-mokumoku.mp4",
      },
      {
        orientation: "landscape",
        compositionId: "WeeklyMokumokuLandscape",
        fileName: "week-mokumoku-landscape.mp4",
      },
    ],
  },
] as const;

export type PromoVariant = (typeof PROMO_VARIANTS)[number];
export type PromoVariantId = PromoVariant["id"];

export function promoVariant(id: string): PromoVariant | undefined {
  return PROMO_VARIANTS.find((variant) => variant.id === id);
}

/**
 * 週次投稿が案内する週。サイトのミニカレンダーと同じ日曜〜土曜。
 * 基準日が日曜ならその日からの週（日曜朝の投稿が、当日に再生成された素材でも同じ週を案内する）。
 * 月〜土なら、その次の土曜の翌日の日曜から。
 * 2026-10-24（土）→ 2026-10-25〜10-31。2026-12-13（日）→ 2026-12-13〜12-19。
 */
export function saturdayPostWeek(today: string): string[] {
  if (!parseDateKey(today)) {
    throw new Error(`不正な日付です: ${today}`);
  }

  const weekday = weekdayIndex(today);
  if (weekday === 0) return weekDates(today);
  const daysUntilSaturday = 6 - weekday;
  return weekDates(addDays(today, daysUntilSaturday + 1));
}

/** 投稿週ごとの A/B。A は短い版（最大 PROMO_EVENT_CAP 件）、B は長い版（尺の上限まで全件）。 */
export type PromoAbVariant = "A" | "B";

/**
 * A/B テストの週（投稿週の weekStart、日曜）。奇数週・偶数週の計算は使わず、この一覧だけで決める。
 * 一覧にない週は A（テスト終了後も、方針が決まるまでは A）。
 */
export const PROMO_AB_WEEKS: Readonly<Record<PromoAbVariant, readonly string[]>> = {
  A: ["2026-12-06", "2026-12-20", "2027-01-03", "2027-01-17", "2027-01-31"],
  B: ["2026-12-13", "2026-12-27", "2027-01-10", "2027-01-24", "2027-02-07"],
};

/** 試しの週。manifest の trial を true にする。 */
export const PROMO_AB_TRIAL_WEEKS: readonly string[] = ["2026-12-06", "2026-12-13"];

export function promoAbVariant(weekStart: string): PromoAbVariant {
  return PROMO_AB_WEEKS.B.includes(weekStart) ? "B" : "A";
}

export function promoAbTrial(weekStart: string): boolean {
  return PROMO_AB_TRIAL_WEEKS.includes(weekStart);
}

export function promoDurationInFrames(cardCount: number): number {
  const middle = cardCount === 0 ? PROMO_EMPTY_FRAMES : cardCount * PROMO_CARD_FRAMES;
  return PROMO_OPENING_FRAMES + middle + PROMO_ENDING_FRAMES;
}

/** 秒。フレーム数を fps で割った値で、上限チェックに使う。 */
export function promoDurationSeconds(cardCount: number): number {
  return promoDurationInFrames(cardCount) / PROMO_FPS;
}

/** B（長い版）の尺の上限（秒）。 */
export const PROMO_LONG_MAX_SECONDS = 140;

/** 尺が `maxSeconds` 以内に収まる最大の件数。 */
export function promoCardCapForSeconds(maxSeconds: number): number {
  let count = 0;
  while (promoDurationSeconds(count + 1) <= maxSeconds) count += 1;
  return count;
}

/** B の件数上限。今のフレーム設定では 67 件（138.8 秒。68 件は 140.8 秒で超える）。 */
export const PROMO_LONG_EVENT_CAP = promoCardCapForSeconds(PROMO_LONG_MAX_SECONDS);

export function promoEventCap(variant: PromoAbVariant): number {
  return variant === "B" ? PROMO_LONG_EVENT_CAP : PROMO_EVENT_CAP;
}

/**
 * サイトの週表示（`keyword=`）と同じ `matchesKeyword` で週内のイベントを選ぶ。
 * 中止（`cancelled`）は動画に渡さない。日付、同じ日の中では開始時刻、その次はタイトル順。
 */
export function selectPromoEvents(
  events: readonly Event[],
  week: readonly string[],
  keyword: string
): Event[] {
  const days = new Set(week);
  return events
    .filter((event) => days.has(event.date) && !event.cancelled && matchesKeyword(event, keyword))
    .sort(compareEvents);
}

/** 同じ日の中で拾う順。定員の大きい順、定員なしは最後、同じ定員なら compareEvents。 */
function compareByLimit(left: Event, right: Event): number {
  if (left.limit !== right.limit) {
    if (left.limit === null) return 1;
    if (right.limit === null) return -1;
    return right.limit - left.limit;
  }
  return compareEvents(left, right);
}

/**
 * 週の後半も載るように、日ごとに分けて日曜→土曜の順に 1 件ずつ拾う。
 * 一周したらまた日曜から。`cap` 件で止め、返す順は compareEvents（動画の表示順）。
 */
export function pickAcrossWeek(
  events: readonly Event[],
  week: readonly string[],
  cap: number
): Event[] {
  const byDay = week.map((day) =>
    events.filter((event) => event.date === day).sort(compareByLimit)
  );
  const picked: Event[] = [];
  for (let round = 0; picked.length < cap; round += 1) {
    let added = false;
    for (const dayEvents of byDay) {
      const next = dayEvents[round];
      if (!next) continue;
      picked.push(next);
      added = true;
      if (picked.length >= cap) break;
    }
    if (!added) break;
  }
  return picked.sort(compareEvents);
}

/**
 * 動画に載せるイベント。variant は投稿週（`week[0]`）で決まり、LT ともくもくで同じになる。
 * A は最大 PROMO_EVENT_CAP 件、B は尺の上限（PROMO_LONG_EVENT_CAP 件）まで全件。
 * 上限を超えたらどちらも pickAcrossWeek で削る。
 */
export function takePromoEvents(
  events: readonly Event[],
  week: readonly string[],
  keyword: string,
  variant: PromoAbVariant = promoAbVariant(week[0] ?? "")
): { matched: Event[]; shown: Event[]; variant: PromoAbVariant } {
  const matched = selectPromoEvents(events, week, keyword);
  const cap = promoEventCap(variant);
  const shown = matched.length <= cap ? matched : pickAcrossWeek(matched, week, cap);
  return { matched, shown, variant };
}

/** カードの場所。オンライン以外は区・県のうしろに会場名を足す。 */
export function promoPlaceLabel(event: Event): string {
  const base = formatPlace(event);
  const venue = event.venueName.trim();
  if (!venue || event.format === "online") return base;
  return `${base} · ${venue}`;
}

export function promoTimeLabel(event: Event): string {
  if (event.end && event.end !== event.start) return `${event.start}–${event.end}`;
  return event.start;
}
