import { formatIsoDate } from "../lib/format";

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_EN = MONTHS_EN.flatMap((m) => [m, m.slice(0, 3)]).join("|");

// Regex sources, to be built into each format's line patterns.
export const DATE_KO =
  "(?<year>\\d{4})년 (?<month>\\d{1,2})월 (?<day>\\d{1,2})일";
export const DATE_EN = `(?<month>${MONTH_EN}) (?<day>\\d{1,2}), (?<year>\\d{4})`;

type Groups = Record<string, string | undefined>;

export function toIsoDate({ year, month, day }: Groups): string {
  const monthIndex = MONTHS_EN.findIndex((m) => m.startsWith(month!));
  return formatIsoDate(
    Number(year),
    monthIndex < 0 ? Number(month) : monthIndex + 1,
    Number(day)
  );
}
