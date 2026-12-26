"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import {
  addDays,
  dateInMonth,
  dayNumber,
  formatDayHeading,
  monthDates,
  monthOptions,
  monthValue,
  weekdayLabel,
} from "@/lib/dates";
import { dayKind, dayKindTextClass, holidayName } from "@/lib/holidays";

function DayChevron({ direction }: { direction: "previous" | "next" }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn("size-4", direction === "previous" && "-scale-x-100")}
      aria-hidden="true"
    >
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type DateNavigationProps = {
  selectedDate: string;
  today: string;
  markedDates?: Set<string>;
  onSelectDate: (date: string) => void;
};

export function DateNavigation({
  selectedDate,
  today,
  markedDates,
  onSelectDate,
}: DateNavigationProps) {
  const days = monthDates(selectedDate);
  const options = monthOptions(today, selectedDate);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeButtonRef = useRef<HTMLButtonElement>(null);
  const lastScrolledDateRef = useRef<string | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const activeButton = activeButtonRef.current;
    if (!scroller || !activeButton) return;
    // 同じ選択日での再実行（開発時の Strict Mode の二重実行など）は初回表示のまま扱う
    const isInitial =
      lastScrolledDateRef.current === null || lastScrolledDateRef.current === selectedDate;
    lastScrolledDateRef.current = selectedDate;

    const scrollerRect = scroller.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();
    const targetLeft =
      scroller.scrollLeft +
      (buttonRect.left - scrollerRect.left) -
      (scroller.clientWidth - activeButton.offsetWidth) / 2;
    const maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const clampedLeft = Math.min(Math.max(0, targetLeft), maxScrollLeft);

    // 初回表示は動かさずに合わせ、以降の日付・月の切替はスムーズに追従する
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = isInitial || reduceMotion ? "auto" : "smooth";

    if (typeof scroller.scrollTo === "function") {
      scroller.scrollTo({ left: clampedLeft, behavior });
    } else {
      scroller.scrollLeft = clampedLeft;
    }
  }, [selectedDate]);

  return (
    <nav
      aria-label="日付"
      className="w-full min-w-0 rounded-lg border border-border bg-card p-2 lg:w-fit lg:p-2.5"
    >
      <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
        <div className="flex items-center gap-2">
          <label className="min-w-0">
            <span className="sr-only">月を選択</span>
            <select
              aria-label="月を選択"
              className="h-9 max-w-full rounded-md border border-border bg-card px-2 text-sm text-foreground"
              value={monthValue(selectedDate)}
              onChange={(event) => onSelectDate(dateInMonth(selectedDate, event.target.value))}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground hover:bg-surface disabled:text-muted"
            onClick={() => onSelectDate(today)}
            disabled={selectedDate === today}
          >
            今日
          </button>
        </div>
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-surface"
            aria-label="前の日"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
          >
            <DayChevron direction="previous" />
          </button>
          <div
            ref={scrollerRef}
            data-testid="date-strip"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain lg:w-[360px] lg:flex-none"
          >
            {days.map((date) => {
              const selected = date === selectedDate;
              const isToday = date === today;
              const isPast = date < today;
              const hasEvent = markedDates?.has(date) ?? false;
              const holiday = holidayName(date);
              const kindClass = dayKindTextClass(dayKind(date));

              return (
                <button
                  key={date}
                  ref={selected ? activeButtonRef : undefined}
                  type="button"
                  aria-pressed={selected}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${formatDayHeading(date)}${holiday ? ` ${holiday}` : ""}${isToday ? " 今日" : ""}`}
                  title={holiday ?? undefined}
                  onClick={() => onSelectDate(date)}
                  className={cn(
                    "flex h-[52px] w-11 shrink-0 flex-col items-center justify-center rounded-md px-0.5 lg:w-12",
                    selected && "bg-primary text-white",
                    !selected && isToday && "text-primary",
                    // 選択中・今日・過去の日は、それぞれの見た目を優先して土日祝の色を付けない。
                    !selected && !isToday && isPast && "text-muted",
                    !selected && !isToday && !isPast && (kindClass || "text-foreground"),
                    !selected && "hover:bg-surface"
                  )}
                >
                  <span className="text-[10px] leading-none">{weekdayLabel(date)}</span>
                  <span className="mt-1 text-sm leading-none font-semibold tabular-nums">
                    {dayNumber(date)}
                  </span>
                  <span className="mt-1 flex h-3 items-center justify-center text-[10px] leading-none">
                    {isToday ? (
                      "今日"
                    ) : hasEvent ? (
                      <span
                        aria-hidden="true"
                        className={cn("size-1 rounded-full", selected ? "bg-white" : "bg-primary")}
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-surface"
            aria-label="次の日"
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
          >
            <DayChevron direction="next" />
          </button>
        </div>
      </div>
    </nav>
  );
}
