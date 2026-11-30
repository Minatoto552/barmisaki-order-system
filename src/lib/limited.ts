/**
 * Limited-time menu periods. Dates are JST calendar dates (YYYY-MM-DD) and the
 * day changes at 05:00, the same boundary the order history uses.
 */
interface LimitedFields {
  limitedFrom?: string;
  limitedUntil?: string;
}

export type LimitedState = "none" | "upcoming" | "active" | "ended";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SHIFT_MS = (9 - 5) * 60 * 60 * 1000;

export const isDateValue = (value: string) =>
  DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Today's service date in JST, rolling over at 05:00. */
export const serviceDate = (now = new Date()) => new Date(now.getTime() + SHIFT_MS).toISOString().slice(0, 10);

export const isLimited = (item: LimitedFields) => Boolean(item.limitedFrom && item.limitedUntil);

export const limitedState = (item: LimitedFields, now = new Date()): LimitedState => {
  if (!item.limitedFrom || !item.limitedUntil) return "none";
  const today = serviceDate(now);
  if (today < item.limitedFrom) return "upcoming";
  if (today > item.limitedUntil) return "ended";
  return "active";
};

export const validateLimitedPeriod = (from: string, until: string): string | null => {
  if (!from && !until) return null;
  if (!from || !until) return "掲載期間の開始日と終了日を両方入力してください。";
  if (!isDateValue(from) || !isDateValue(until)) return "掲載期間の日付が正しくありません。";
  if (from > until) return "終了日は開始日と同じか、それより後にしてください。";
  return null;
};

const monthDay = (value: string) => `${Number(value.slice(5, 7))}/${Number(value.slice(8, 10))}`;

export const formatPeriod = (from: string, until: string) => `${monthDay(from)} – ${monthDay(until)}`;
