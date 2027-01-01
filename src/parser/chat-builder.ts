import type { Chat, Message } from "../types";

// Collects what every export format has in common: one header per date, the set
// of speakers, and message text that runs over several lines.
export class ChatBuilder {
  currentDate = "";
  private readonly users = new Set<string>();
  private readonly messages: Message[] = [];
  private blankLines = 0;

  setDate(date: string): void {
    this.blankLines = 0;
    if (this.currentDate === date) return;
    this.currentDate = date;
    this.messages.push({ kind: "date-header", date });
  }

  addMessage(username: string, time: string, text: string): void {
    this.blankLines = 0;
    if (username.trim().length > 0) this.users.add(username);
    this.messages.push({
      kind: "plain",
      username,
      date: this.currentDate,
      time,
      text,
    });
  }

  addNotification(text: string): void {
    this.blankLines = 0;
    this.messages.push({ kind: "notification", date: this.currentDate, text });
  }

  addContinuation(line: string): void {
    // Exports also put a blank line before a date separator, so blank lines
    // belong to the message only once more of its text follows.
    if (line.length === 0) {
      this.blankLines++;
      return;
    }
    const last = this.messages[this.messages.length - 1];
    if (last?.kind === "plain" || last?.kind === "notification") {
      last.text += "\n".repeat(this.blankLines + 1) + line;
    }
    this.blankLines = 0;
  }

  build(roomName: string | ((users: string[]) => string)): Chat {
    const users = [...this.users].sort((a, b) => a.localeCompare(b));
    return {
      roomName: typeof roomName === "string" ? roomName : roomName(users),
      users,
      messages: this.messages,
    };
  }
}
