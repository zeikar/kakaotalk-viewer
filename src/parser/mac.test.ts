import { describe, expect, test } from "vitest";
import { parseMac } from "./mac";

describe("parseMac", () => {
  test("returns null when there is no header line", () => {
    expect(parseMac("Date,User,Message")).toBeNull();
  });

  test("returns null when there are no CSV rows", () => {
    expect(parseMac("Date,User,Message\n")).toBeNull();
  });

  test("parses quoted CSV rows, escaped quotes, multiline messages, and notifications", () => {
    const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"테스트","ㅎㅇ
""인용"" 포함"
2021-12-29 20:37:00,"나","반가워"
2021-12-29 20:37:30,"","시스템 알림"
2021-12-29 20:38:00,"테스트","테스트 invited 나 and."
2021-12-29 20:39:00,"나","나님이 나갔습니다."
2021-12-29 20:40:00,"Stewie","Stewie left this chatroom."
2021-12-29 20:40:30,"테스트","테스트 joined this chatroom."
2021-12-29 20:40:45,"나","수아 has been removed from this chatroom."
2021-12-29 20:41:00,"테스트","다시 말함"
2021-12-30 01:02:00,"수아","다음날 메시지"
`);

    expect(chat).toEqual({
      roomName: "나, 수아, 테스트",
      users: ["나", "수아", "테스트"],
      messages: [
        {
          kind: "date-header",
          date: "2021-12-29",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:36",
          text: "ㅎㅇ\n\"인용\" 포함",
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
          username: "",
          date: "2021-12-29",
          time: "20:37",
          text: "시스템 알림",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "테스트님이 나님을 초대하였습니다.",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "나님이 나갔습니다.",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "Stewie left this chatroom.",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "테스트 joined this chatroom.",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "수아 has been removed from this chatroom.",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:41",
          text: "다시 말함",
        },
        {
          kind: "date-header",
          date: "2021-12-30",
        },
        {
          kind: "plain",
          username: "수아",
          date: "2021-12-30",
          time: "01:02",
          text: "다음날 메시지",
        },
      ],
    });
  });

  test("treats rows with empty date as notifications using the prior currentDate", () => {
    const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"테스트","ㅎㅇ"
,"","The message has been deleted."
2021-12-29 20:37:00,"나","반가워"`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2021-12-29" },
      {
        kind: "plain",
        username: "테스트",
        date: "2021-12-29",
        time: "20:36",
        text: "ㅎㅇ",
      },
      {
        kind: "notification",
        date: "2021-12-29",
        text: "The message has been deleted.",
      },
      {
        kind: "plain",
        username: "나",
        date: "2021-12-29",
        time: "20:37",
        text: "반가워",
      },
    ]);
  });

  test("uses 단체방 for rooms with more than three users", () => {
    const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"a","1"
2021-12-29 20:37:00,"b","2"
2021-12-29 20:38:00,"c","3"
2021-12-29 20:39:00,"d","4"`);

    expect(chat?.roomName).toBe("단체방");
  });

  test("keeps lines that are not rows with the message before them", () => {
    const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"테스트","ㅎㅇ"
garbage
not a date,"나","행이 아닌 줄"
2021-12-29 20:36:30
2021-12-29 20:36:40,"나"
2021-12-29 20:37:00,나,반가워, 진짜로
2021-12-29 20:38:00,"수아","끝이 잘린 메시지`);

    expect(chat?.messages.slice(1)).toMatchObject([
      {
        username: "테스트",
        time: "20:36",
        text: 'ㅎㅇ\ngarbage\nnot a date,"나","행이 아닌 줄"\n2021-12-29 20:36:30\n2021-12-29 20:36:40,"나"',
      },
      { username: "나", time: "20:37", text: "반가워, 진짜로" },
      { username: "수아", time: "20:38", text: "끝이 잘린 메시지" },
    ]);
  });

  test("parses files saved again without quotes or seconds", () => {
    const chat = parseMac(`\uFEFFDate,User,Message\r
2021-12-29 9:36,수아,ㅎㅇ\r
2021.12.29 9:37,수아,"반가워"\r
,,The message has been deleted.\r
`);

    expect(chat?.messages.slice(1)).toMatchObject([
      { username: "수아", time: "09:36", text: "ㅎㅇ" },
      { username: "수아", time: "09:37", text: "반가워" },
      { kind: "notification", text: "The message has been deleted." },
    ]);
  });

  test("parses Korean join and invite notices as notifications", () => {
    const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"수아","수아님이 들어왔습니다.
운영정책을 위반한 메시지로 신고 접수 시 이용이 제한될 수 있습니다."
2021-12-29 20:37:00,"수아","수아님이 지민님을 초대했습니다."
2021-12-29 20:38:00,"","수아 invited 지민."`);

    expect(chat?.messages.slice(1).map((m) => m.kind)).toEqual([
      "notification",
      "notification",
      "notification",
    ]);
  });

  test.each(["Yesterday I invited Bob.", "수아 invited 지민"])(
    "keeps the typed sentence %s as a message",
    (text) => {
      const chat = parseMac(`Date,User,Message
2021-12-29 20:36:00,"수아","${text}"`);

      expect(chat?.messages[1]).toMatchObject({ kind: "plain", text });
    }
  );

  test("returns null when no line is a row", () => {
    expect(parseMac("Date,User,Message\ngarbage")).toBeNull();
  });
});
