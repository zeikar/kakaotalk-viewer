import type { Chat } from "../types";
import { convert12TimeTo24Time } from "../lib/format";
import { ChatBuilder } from "./chat-builder";
import { toIsoDate } from "./dates";
import { isNotice } from "./notice";

// date,"user","message" where a quoted field can hold "" escapes and newlines.
// The date is empty for some notices. Files saved again elsewhere can lose the
// quotes and change the date's look, and ones cut short lack the last quote.
const ROW =
  /(?:(\d{4})[-./](\d{1,2})[-./](\d{1,2}) (\d{1,2}:\d{2})(?::\d{2})?)?,("[^"]*(?:""[^"]*)*"|[^",\n]*),("[^"]*(?:""[^"]*)*(?:"|$)|[^\n]*)[^\n]*(?:\n|$)/y;

export function parseMac(text: string): Chat | null {
  const headerEnd = text.indexOf("\n");
  if (headerEnd < 0) return null;

  const chat = new ChatBuilder();
  let hasRows = false;

  ROW.lastIndex = headerEnd + 1;
  while (ROW.lastIndex < text.length) {
    const start = ROW.lastIndex;
    const match = ROW.exec(text);

    if (!match) {
      // Not a row: most likely the rest of an unquoted multi-line message.
      const newline = text.indexOf("\n", start);
      const end = newline < 0 ? text.length : newline;
      chat.addContinuation(text.slice(start, end).replace(/\r$/, ""));
      ROW.lastIndex = end + 1;
      continue;
    }

    hasRows = true;
    const [, year, month, day, time] = match;
    const user = unquote(match[5]);
    const message = unquote(match[6]);

    if (!year) {
      chat.addNotification(message);
      continue;
    }

    chat.setDate(toIsoDate({ year, month, day }));
    const notice = getNoticeText(user, message);
    if (notice) chat.addNotification(notice);
    else chat.addMessage(user, convert12TimeTo24Time(time), message);
  }

  if (!hasRows) return null;
  return chat.build((users) =>
    users.length <= 3 ? users.join(", ") : "단체방"
  );
}

function getNoticeText(user: string, message: string): string | null {
  // Only on the inviter's own row or an unnamed one, so that a typed sentence isn't taken for one.
  const invite = message.match(/^(.*) invited (.*?)( and)?\.$/);
  if (invite && (user === "" || user === invite[1])) {
    return `${invite[1]}님이 ${invite[2]}님을 초대하였습니다.`;
  }

  return isNotice(message) ? message : null;
}

function unquote(field: string): string {
  if (!field.startsWith('"')) return field.replace(/\r$/, "");
  return field.replace(/^"|"$/g, "").replace(/""/g, '"');
}
