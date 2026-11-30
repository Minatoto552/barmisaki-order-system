import { describe, expect, it } from "vitest";

import { formatPeriod, limitedState, serviceDate, validateLimitedPeriod } from "./limited";

const jst = (value: string) => new Date(`${value}+09:00`);

describe("期間限定メニューの掲載期間", () => {
  it("営業日は日本時間の5時で切り替わる", () => {
    expect(serviceDate(jst("2026-11-02T04:59:00"))).toBe("2026-11-01");
    expect(serviceDate(jst("2026-11-02T05:00:00"))).toBe("2026-11-02");
  });

  it("開始前・掲載中・終了後を判定する", () => {
    const item = { limitedFrom: "2026-11-01", limitedUntil: "2026-11-30" };
    expect(limitedState(item, jst("2026-10-31T12:00:00"))).toBe("upcoming");
    expect(limitedState(item, jst("2026-11-01T05:00:00"))).toBe("active");
    expect(limitedState(item, jst("2026-12-01T04:00:00"))).toBe("active");
    expect(limitedState(item, jst("2026-12-01T05:00:00"))).toBe("ended");
    expect(limitedState({}, jst("2026-11-10T12:00:00"))).toBe("none");
  });

  it("期間の入力を検証する", () => {
    expect(validateLimitedPeriod("", "")).toBeNull();
    expect(validateLimitedPeriod("2026-11-01", "")).toMatch("両方");
    expect(validateLimitedPeriod("2026-11-30", "2026-11-01")).toMatch("終了日");
    expect(validateLimitedPeriod("2026-11-01", "2026-11-01")).toBeNull();
  });

  it("期間を月/日で表示する", () => {
    expect(formatPeriod("2026-11-01", "2026-12-25")).toBe("11/1 – 12/25");
  });
});
