import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DateNavigation } from "@/components/date-navigation";

describe("DateNavigation", () => {
  it("対象月の全日から日付と月を選べる", async () => {
    const user = userEvent.setup();
    const onSelectDate = vi.fn();

    render(
      <DateNavigation selectedDate="2026-09-24" today="2026-09-24" onSelectDate={onSelectDate} />
    );

    const strip = screen.getByTestId("date-strip");
    expect(within(strip).getAllByRole("button")).toHaveLength(30);

    expect(screen.getByRole("button", { name: "9月24日（木） 今日" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await user.click(screen.getByRole("button", { name: "次の日" }));
    expect(onSelectDate).toHaveBeenCalledWith("2026-09-25");

    await user.click(screen.getByRole("button", { name: "9月21日（月） 敬老の日" }));
    expect(onSelectDate).toHaveBeenCalledWith("2026-09-21");

    await user.click(screen.getByRole("button", { name: "9月1日（火）" }));
    expect(onSelectDate).toHaveBeenCalledWith("2026-09-01");

    await user.click(screen.getByRole("button", { name: "9月30日（水）" }));
    expect(onSelectDate).toHaveBeenCalledWith("2026-09-30");

    await user.selectOptions(screen.getByRole("combobox", { name: "月を選択" }), "2026-10");
    expect(onSelectDate).toHaveBeenCalledWith("2026-10-24");
  });

  it("月の日数に応じて 28日・29日・31日分を描画する", () => {
    const { rerender } = render(
      <DateNavigation selectedDate="2026-12-26" today="2026-12-26" onSelectDate={vi.fn()} />
    );
    expect(within(screen.getByTestId("date-strip")).getAllByRole("button")).toHaveLength(31);

    rerender(
      <DateNavigation selectedDate="2026-02-15" today="2026-02-15" onSelectDate={vi.fn()} />
    );
    expect(within(screen.getByTestId("date-strip")).getAllByRole("button")).toHaveLength(28);

    rerender(
      <DateNavigation selectedDate="2028-02-15" today="2028-02-15" onSelectDate={vi.fn()} />
    );
    expect(within(screen.getByTestId("date-strip")).getAllByRole("button")).toHaveLength(29);
  });

  it("土曜は青、日曜・祝日は赤にし、選択中・今日・過去の日は色を付けない", () => {
    render(<DateNavigation selectedDate="2026-10-10" today="2026-10-08" onSelectDate={vi.fn()} />);

    const saturday = screen.getByRole("button", { name: "10月10日（土）" });
    expect(saturday).toHaveClass("bg-primary", "text-white");
    expect(saturday).not.toHaveClass("text-saturday");

    expect(screen.getByRole("button", { name: "10月11日（日）" })).toHaveClass("text-holiday");
    const holiday = screen.getByRole("button", { name: "10月12日（月） スポーツの日" });
    expect(holiday).toHaveClass("text-holiday");
    expect(holiday).toHaveAttribute("title", "スポーツの日");
    expect(screen.getByRole("button", { name: "10月13日（火）" })).toHaveClass("text-foreground");

    const today = screen.getByRole("button", { name: "10月8日（木） 今日" });
    expect(today).toHaveClass("text-primary");
    expect(screen.getByRole("button", { name: "10月7日（水）" })).toHaveClass("text-muted");
  });

  it("今日が土曜のときは青を混ぜず今日の赤だけにする", () => {
    render(<DateNavigation selectedDate="2026-10-08" today="2026-10-10" onSelectDate={vi.fn()} />);

    const today = screen.getByRole("button", { name: "10月10日（土） 今日" });
    expect(today).toHaveClass("text-primary");
    expect(today).not.toHaveClass("text-saturday");
    expect(today).not.toHaveClass("text-foreground");
    // 今日より前の日曜（10/4）は過去色、今日より後の日曜（10/11）は赤
    expect(screen.getByRole("button", { name: "10月4日（日）" })).toHaveClass("text-muted");
    expect(screen.getByRole("button", { name: "10月11日（日）" })).toHaveClass("text-holiday");
  });

  it("初回表示と日付切替で選択中の日付が横スクロールの中央へ追従する", () => {
    const { rerender } = render(
      <DateNavigation selectedDate="2026-12-15" today="2026-12-26" onSelectDate={vi.fn()} />
    );

    const strip = screen.getByTestId("date-strip");
    const scrollTo = vi.fn();
    Object.defineProperty(strip, "scrollTo", { value: scrollTo, configurable: true });
    Object.defineProperty(strip, "clientWidth", { value: 260, configurable: true });
    Object.defineProperty(strip, "scrollWidth", { value: 1500, configurable: true });
    Object.defineProperty(strip, "scrollLeft", { value: 0, writable: true, configurable: true });
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue({
      left: 40,
      right: 300,
      top: 0,
      bottom: 52,
      width: 260,
      height: 52,
      x: 40,
      y: 0,
      toJSON: () => {},
    });

    const target = screen.getByRole("button", { name: "12月20日（日）" });
    Object.defineProperty(target, "offsetWidth", { value: 44, configurable: true });
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
      left: 952,
      right: 996,
      top: 0,
      bottom: 52,
      width: 44,
      height: 52,
      x: 952,
      y: 0,
      toJSON: () => {},
    });

    rerender(
      <DateNavigation selectedDate="2026-12-20" today="2026-12-26" onSelectDate={vi.fn()} />
    );

    // targetLeft = 0 + (952 - 40) - (260 - 44) / 2 = 912 - 108 = 804
    expect(scrollTo).toHaveBeenCalledWith({ left: 804, behavior: "smooth" });
  });

  describe("横スクロールの追従の動き", () => {
    const proto = HTMLElement.prototype as unknown as { scrollTo?: unknown };
    let scrollTo: ReturnType<typeof vi.fn>;

    function mockReducedMotion(reduce: boolean) {
      vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
          ({
            matches: reduce && query === "(prefers-reduced-motion: reduce)",
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
          }) as MediaQueryList
      );
    }

    beforeEach(() => {
      scrollTo = vi.fn();
      proto.scrollTo = scrollTo;
    });

    afterEach(() => {
      delete proto.scrollTo;
      vi.restoreAllMocks();
    });

    it("初回表示はアニメーションなしで選択中の日付に合わせる", () => {
      render(
        <DateNavigation selectedDate="2026-12-26" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      expect(scrollTo).toHaveBeenCalled();
      for (const [options] of scrollTo.mock.calls) {
        expect(options).toMatchObject({ behavior: "auto" });
      }
    });

    it("初回表示より後の月の切替はスムーズに追従する", () => {
      const { rerender } = render(
        <DateNavigation selectedDate="2026-12-26" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      scrollTo.mockClear();
      rerender(
        <DateNavigation selectedDate="2027-01-26" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      expect(scrollTo).toHaveBeenCalled();
      expect(scrollTo.mock.calls.at(-1)?.[0]).toMatchObject({ behavior: "smooth" });
    });

    it("視差効果を減らす設定のときは日付・月の切替もアニメーションなしにする", () => {
      mockReducedMotion(true);
      const { rerender } = render(
        <DateNavigation selectedDate="2026-12-26" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      scrollTo.mockClear();
      rerender(
        <DateNavigation selectedDate="2026-12-27" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      rerender(
        <DateNavigation selectedDate="2027-01-27" today="2026-12-26" onSelectDate={vi.fn()} />
      );
      expect(scrollTo).toHaveBeenCalledTimes(2);
      for (const [options] of scrollTo.mock.calls) {
        expect(options).toMatchObject({ behavior: "auto" });
      }
    });
  });
});
