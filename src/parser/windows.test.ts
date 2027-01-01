import { describe, expect, test } from "vitest";
import { parseWindows } from "./windows";

describe("parseWindows", () => {
  test("returns null for too-short exports", () => {
    expect(parseWindows("one\ntwo\nthree")).toBeNull();
  });

  test("parses messages, invite/leave notifications, and multiline text", () => {
    const chat = parseWindows(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17

--------------- 2021년 12월 29일 수요일 ---------------
[] [20:35] 시스템 알림
[테스트] [20:36] ㅎㅇ
이어지는 줄
수아님을 초대하였습니다.
테스트님이 나갔습니다.
[나] [20:37] 반가워
[나] [20:38] 또 말함`);

    expect(chat).toEqual({
      roomName: "테스트",
      users: ["나", "테스트"],
      messages: [
        {
          kind: "date-header",
          date: "2021-12-29",
        },
        {
          kind: "plain",
          username: "",
          date: "2021-12-29",
          time: "20:35",
          text: "시스템 알림",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:36",
          text: "ㅎㅇ\n이어지는 줄",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "수아님을 초대하였습니다.",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "테스트님이 나갔습니다.",
        },
        {
          kind: "plain",
          username: "나",
          date: "2021-12-29",
          time: "20:37",
          text: "반가워",
        },
        {
          kind: "plain",
          username: "나",
          date: "2021-12-29",
          time: "20:38",
          text: "또 말함",
        },
      ],
    });
  });

  test("parses English-locale date separators", () => {
    const chat = parseWindows(`테스트 님과 카카오톡 대화
저장한 날짜 : 2023년 7월 22일 오후 11:34

--------------- Saturday, July 22, 2023 ---------------
[테스트] [23:34] 첫째 날
--------------- Sunday, July 23, 2023 ---------------
[지민] [00:00] 둘째 날`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2023-07-22" },
      {
        kind: "plain",
        username: "테스트",
        date: "2023-07-22",
        time: "23:34",
        text: "첫째 날",
      },
      { kind: "date-header", date: "2023-07-23" },
      {
        kind: "plain",
        username: "지민",
        date: "2023-07-23",
        time: "00:00",
        text: "둘째 날",
      },
    ]);
  });

  test("parses Korean 12-hour message times from PC exports", () => {
    const chat = parseWindows(`P2 님과 카카오톡 대화
저장한 날짜 : 2019-08-14 13:25:39

--------------- 2017년 10월 29일 일요일 ---------------
[P2] [오후 10:10] 저 소가 무슨 소인지가 궁금했음 ?
[P1] [오전 12:23] ㅇㅇㅇㅇㅇ`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2017-10-29" },
      {
        kind: "plain",
        username: "P2",
        date: "2017-10-29",
        time: "22:10",
        text: "저 소가 무슨 소인지가 궁금했음 ?",
      },
      {
        kind: "plain",
        username: "P1",
        date: "2017-10-29",
        time: "00:23",
        text: "ㅇㅇㅇㅇㅇ",
      },
    ]);
  });

  test("ignores unmatched leading lines before the first message", () => {
    const chat = parseWindows(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17

unexpected line`);

    expect(chat).toEqual({
      roomName: "테스트",
      users: [],
      messages: [],
    });
  });

  test.each([
    "지민님이 들어왔습니다.",
    "지민님이 나갔습니다.",
    "수아님이 지민님을 초대했습니다.",
    "지민님을 내보냈습니다.",
    "지민님이 들어왔습니다.운영정책을 위반한 메시지로 신고 접수 시 이용이 제한될 수 있습니다.",
    "수아님을 초대하였습니다.",
    "채팅방 관리자가 메시지를 가렸습니다.",
    "관리자가 메시지를 가렸습니다.",
    "메시지가 삭제되었습니다.",
    "지민 joined this chatroom.",
    "지민 left this chatroom.",
    "지민 has been removed from this chatroom.",
  ])("parses %s as a notification", (notice) => {
    const chat = parseWindows(`테스트방 님과 카카오톡 대화
저장한 날짜 : 2022-01-11 16:40:00

--------------- 2022년 1월 10일 월요일 ---------------
[수아] [오후 8:36] ㅎㅇ
${notice}
[나] [오후 8:40] 반가워`);

    expect(chat?.messages.slice(1)).toEqual([
      {
        kind: "plain",
        username: "수아",
        date: "2022-01-10",
        time: "20:36",
        text: "ㅎㅇ",
      },
      { kind: "notification", date: "2022-01-10", text: notice },
      {
        kind: "plain",
        username: "나",
        date: "2022-01-10",
        time: "20:40",
        text: "반가워",
      },
    ]);
  });

  test("keeps pasted chat text and bracketed names apart", () => {
    const chat = parseWindows(`테스트방 님과 카카오톡 대화
저장한 날짜 : 2022-01-11 16:40:00

--------------- 2022년 1월 10일 월요일 ---------------
[나] [오후 8:40] [수아] [오후 8:36] ㅎㅇ
[[회사] 지민] [오후 8:41] 반가워

`);

    expect(chat?.users).toEqual(["[회사] 지민", "나"]);
    expect(chat?.messages[1]).toMatchObject({
      username: "나",
      time: "20:40",
      text: "[수아] [오후 8:36] ㅎㅇ",
    });
    expect(chat?.messages[2]).toMatchObject({ text: "반가워" });
  });

  test("parses English exports with AM/PM after the time", () => {
    const chat = parseWindows(`테스트방 with KakaoTalk Chats
Date Saved : 2015-08-03 00:47:14

--------------- Saturday, August 1, 2015 ---------------
[수아] [2:37 PM] ㅎㅇ
[나] [12:05 AM] 반가워`);

    expect(chat?.roomName).toBe("테스트방");
    expect(chat?.messages).toMatchObject([
      { kind: "date-header", date: "2015-08-01" },
      { username: "수아", time: "14:37", text: "ㅎㅇ" },
      { username: "나", time: "00:05", text: "반가워" },
    ]);
  });

  test("keeps text that follows a line worded like a notice", () => {
    const chat = parseWindows(`테스트방 님과 카카오톡 대화
저장한 날짜 : 2022-01-11 16:40:00

--------------- 2022년 1월 10일 월요일 ---------------
[수아] [오후 8:36] 소식
지민님이 들어왔습니다.
다들 인사해요`);

    expect(chat?.messages[2]).toMatchObject({
      kind: "notification",
      text: "지민님이 들어왔습니다.\n다들 인사해요",
    });
  });
});
