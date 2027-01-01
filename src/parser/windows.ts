import type { Chat } from "../types";
import { convert12TimeTo24Time } from "../lib/format";
import { ChatBuilder } from "./chat-builder";
import { DATE_EN, DATE_KO, toIsoDate } from "./dates";
import { isNotice } from "./notice";
import { parseRoomName } from "./room-name";

const DATE_LINE_KO = new RegExp(`^-{15} ${DATE_KO} .*-{15}$`);
const DATE_LINE_EN = new RegExp(`^-{15} \\w+, ${DATE_EN} -{15}$`);
// The name is matched lazily so that chat text pasted into a message isn't taken
// for part of it. `s` because text can contain U+2028, which `.` otherwise stops at.
const MESSAGE_LINE =
  /^\[(.*?)\] \[(?:(오전|오후) )?(\d{1,2}:\d{1,2})(?: ([AP]M))?\] (.*)$/s;

export function parseWindows(text: string): Chat | null {
  const lines = text.split(/\r?\n/);
  if (lines.length <= 3) return null;

  const chat = new ChatBuilder();

  for (const line of lines.slice(3)) {
    const date = line.match(DATE_LINE_KO) ?? line.match(DATE_LINE_EN);
    if (date) {
      chat.setDate(toIsoDate(date.groups!));
      continue;
    }

    const message = line.match(MESSAGE_LINE);
    if (message) {
      const [, username, ampmKo, time, ampmEn, text] = message;
      chat.addMessage(
        username,
        convert12TimeTo24Time(time, ampmKo ?? ampmEn),
        text
      );
    } else if (isNotice(line)) {
      chat.addNotification(line);
    } else {
      chat.addContinuation(line);
    }
  }

  return chat.build(parseRoomName(lines[0]));
}
