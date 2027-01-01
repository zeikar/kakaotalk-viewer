const DELETED = /^(메시지가 삭제되었습니다|The message has been deleted)\.$/;

// Windows and macOS exports don't mark system notices, so they can only be told
// apart by wording. The whole line has to match, as people type these words too.
const NOTICE_PATTERNS = [
  // Joining an open chat can add a policy warning about the exporter's account.
  /^.+님이 들어왔습니다\.(\s*운영정책[\s\S]*)?$/,
  /^.+님이 나갔습니다\.$/,
  /^.+님을 (초대하였|초대했|내보냈)습니다\.$/,
  /^(채팅방 )?관리자가 메시지를 가렸습니다\.$/,
  /^.+ (joined|left|has been removed from) this chatroom\.$/,
  DELETED,
];

export function isNotice(text: string): boolean {
  return NOTICE_PATTERNS.some((pattern) => pattern.test(text));
}

// The one notice that mobile exports write without a timestamp.
export function isDeletedNotice(text: string): boolean {
  return DELETED.test(text);
}
