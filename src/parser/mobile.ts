import type { Chat } from "../types";
import { convert12TimeTo24Time } from "../lib/format";
import { ChatBuilder } from "./chat-builder";
import { DATE_EN, DATE_KO, toIsoDate } from "./dates";
import { isDeletedNotice } from "./notice";
import { parseRoomName } from "./room-name";

// Newer exports put a no-break space next to the AM/PM marker.
const SPACE = "[ \\u00A0\\u202F]";
const TIME = `(?:(?<ampmKo>오전|오후)${SPACE})?(?<time>\\d{1,2}:\\d{2})(?:${SPACE}?(?<ampmEn>[AaPp][Mm]))?`;
const numericDate = (separator: string) =>
  `(?<year>\\d{4})${separator}(?<month>\\d{1,2})${separator}(?<day>\\d{1,2})`;

// How Android and iOS stamp their entries, by app version, OS and language.
const TIMESTAMPS = [
  `${DATE_KO} ${TIME}`,
  `${numericDate("\\. ?")}\\. ${TIME}`,
  `${numericDate("-")} ${TIME}`,
  `${DATE_EN}(?:,| at)? ${TIME}`,
  `${TIME}, ${DATE_KO}`,
  `${TIME}, ${DATE_EN}`,
  // iOS without a date, not to be confused with the time-first stamps above.
  `(?<ampmKo>오전|오후) (?<time>\\d{1,2}:\\d{2})(?!, \\d{4}년 \\d)`,
];

// After the timestamp: nothing (Android's date separator), ", name : text",
// ", notice" or ": notice". `s` because text can contain U+2028, which `.`
// otherwise stops at.
const ENTRIES = TIMESTAMPS.map(
  (timestamp) =>
    new RegExp(
      `^${timestamp}(?:, (?:(?<username>.*?) : )?(?<text>.*)|: (?<notice>.*))?$`,
      "s"
    )
);

const IOS_SEPARATORS = [
  new RegExp(`^${DATE_KO} [월화수목금토일]요일$`),
  new RegExp(`^\\w+day, ${DATE_EN}$`),
];

const TITLE_LINES = 2;
const DETECTION_LINES = 1000;

export function parseMobile(text: string): Chat | null {
  const lines = text.split(/\r?\n/);
  const body = lines.slice(TITLE_LINES);

  const entryPattern = detectEntryPattern(body.slice(0, DETECTION_LINES));
  if (!entryPattern) return null;

  const chat = new ChatBuilder();

  body.forEach((line, index) => {
    const entry = line.match(entryPattern)?.groups;
    const content = entry?.text ?? entry?.notice;

    if (!entry || content === undefined) {
      const separator = entry ?? matchIosSeparator(line);
      const date = separator?.year && toIsoDate(separator);
      if (date && startsDay(body, index, date, entryPattern)) {
        chat.setDate(date);
      } else if (isDeletedNotice(line)) {
        chat.addNotification(line);
      } else {
        chat.addContinuation(line);
      }
      return;
    }

    if (entry.year) chat.setDate(toIsoDate(entry));

    if (entry.username === undefined) {
      chat.addNotification(content);
    } else {
      const time = convert12TimeTo24Time(
        entry.time,
        entry.ampmKo ?? entry.ampmEn
      );
      chat.addMessage(entry.username, time, content);
    }
  });

  return chat.build(parseRoomName(lines[0]));
}

// Going by the most common timestamp, rather than accepting any of them on every
// line, keeps timestamp-like lines inside messages from being taken for entries.
function detectEntryPattern(lines: string[]): RegExp | null {
  let best: RegExp | null = null;
  let bestCount = 0;
  for (const pattern of ENTRIES) {
    const count = lines.filter((line) => pattern.test(line)).length;
    if (count > bestCount) {
      best = pattern;
      bestCount = count;
    }
  }
  return best;
}

// People type dates on a line of their own too. A separator is followed by an
// entry of its date, or by a deleted message, which carries no date. Where no
// entry does, a blank line above is a sign of a separator as well.
function startsDay(
  lines: string[],
  index: number,
  date: string,
  entryPattern: RegExp
): boolean {
  let next = index + 1;
  while (lines[next] === "") next++;
  const nextLine = lines[next] ?? "";
  if (isDeletedNotice(nextLine)) return true;

  const entry = nextLine.match(entryPattern)?.groups;
  if (entry?.year) return toIsoDate(entry) === date;
  return !!entry || (!hasDates(entryPattern) && lines[index - 1] === "");
}

function hasDates(entryPattern: RegExp): boolean {
  return entryPattern.source.includes("<year>");
}

function matchIosSeparator(line: string) {
  for (const pattern of IOS_SEPARATORS) {
    const match = line.match(pattern);
    if (match) return match.groups;
  }
  return undefined;
}
