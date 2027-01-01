import type { Chat } from "../types";
import { parseMac } from "./mac";
import { parseMobile } from "./mobile";
import { parseWindows } from "./windows";

export function parseKakaoTalkText(text: string): Chat | null {
  const lines = text.split(/\r?\n/, 6);

  if (lines[0]?.includes("Date,User,Message")) {
    return parseMac(text);
  }

  // Usually the fourth line, but the blank lines above it vary.
  if (lines.some((line) => /^-{15} .+ -{15}$/.test(line))) {
    return parseWindows(text);
  }

  return parseMobile(text);
}
