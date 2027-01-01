// The header adds the member count itself, so the export's own count is dropped.
const TITLE_PATTERNS = [
  /^(.*?) ?님과 카카오톡 대화/,
  /^(.*) \(\d+명\)과 카카오톡 대화/,
  /^(.*) 카카오톡 대화/,
  /^(.*) with KakaoTalk Chats$/,
  /^KakaoTalk Chats (?:with )?(.*?)(?: \(\d+(?: people)?\))?(?:-\d+\.txt)?$/,
];

export function parseRoomName(titleLine: string): string {
  const title = titleLine.replace(/^\uFEFF/, "");
  for (const pattern of TITLE_PATTERNS) {
    const match = title.match(pattern);
    if (match) return match[1];
  }
  return title;
}
