import { describe, expect, test } from "vitest";
import { parseMobile } from "./mobile";

describe("parseMobile: Android", () => {
  test("parses room names ending with 님과", () => {
    const chat = parseMobile(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 오후 8:36
2021년 12월 29일 오후 8:36, 테스트 : ㅎㅇ`);

    expect(chat?.roomName).toBe("테스트");
  });

  test("parses messages, notifications, and multiline text", () => {
    const chat = parseMobile(`팀 채팅방 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 오후 8:36
2021년 12월 29일 오후 8:35,  : 시스템 알림
2021년 12월 29일 오후 8:36, 테스트 : ㅎㅇ
이어지는 줄
2021년 12월 29일 오후 8:37, 나 : 반가워
2021년 12월 29일 오후 8:38, 테스트님이 나갔습니다.`);

    expect(chat).toEqual({
      roomName: "팀 채팅방",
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
          kind: "plain",
          username: "나",
          date: "2021-12-29",
          time: "20:37",
          text: "반가워",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "테스트님이 나갔습니다.",
        },
      ],
    });
  });

  test("ignores unmatched lines before the first plain message", () => {
    const chat = parseMobile(`팀 채팅방 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


알 수 없는 줄
2021년 12월 29일 오후 8:36, 알 수 없는 알림
broken, comma line
2021년 12월 29일 오후 8:37, 테스트 : 이후 메시지`);

    expect(chat).toEqual({
      roomName: "팀 채팅방",
      users: ["테스트"],
      messages: [
        { kind: "date-header", date: "2021-12-29" },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "알 수 없는 알림\nbroken, comma line",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:37",
          text: "이후 메시지",
        },
      ],
    });
  });

  test("does not repeat date headers for the same date", () => {
    const chat = parseMobile(`데모 채팅방 카카오톡 대화
저장한 날짜 : 2026년 4월 24일 오후 9:30


2026년 4월 24일 오후 8:56
2026년 4월 24일 오후 8:56, 지민 : 스크린샷용 데모 한번 뽑아보자

2026년 4월 24일 오후 9:12
2026년 4월 24일 오후 9:12, 나 : 날짜 헤더는 한 번만 보여야 함`);

    expect(
      chat?.messages.filter(
        (message) =>
          message.kind === "date-header" && message.date === "2026-04-24"
      )
    ).toHaveLength(1);
  });

  test("keeps colons in message text out of usernames", () => {
    const chat = parseMobile(`데모 채팅방 카카오톡 대화
저장한 날짜 : 2026년 4월 24일 오후 9:30


2026년 4월 24일 오후 9:00
2026년 4월 24일 오후 9:00, 테스트 : Day 1 : https://example.com/one
Day 2 : https://example.com/two`);

    expect(chat?.users).toEqual(["테스트"]);
    expect(chat?.messages[1]).toEqual({
      kind: "plain",
      username: "테스트",
      date: "2026-04-24",
      time: "21:00",
      text: "Day 1 : https://example.com/one\nDay 2 : https://example.com/two",
    });
  });

  test("keeps the former public sample behavior", () => {
    const chat = parseMobile(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 오후 8:36
2021년 12월 29일 오후 8:36, 테스트 : ㅎㅇ
2021년 12월 29일 오후 8:37, 나 : ㅎㅇ
2021년 12월 29일 오후 8:41, 테스트 : ㅎㅇㅎㅇ
2021년 12월 29일 오후 8:41, 테스트 : ㅎㅇㅎㅇ

2021년 12월 30일 오후 10:06
2021년 12월 30일 오후 10:06, 나 : Welcome to RegExr 0.3b, an intuitive tool for learning, writing, and testing Regular Expressions. Key features include: 
www.google.com
* real time results: shows results as you type 
* code hinting: roll over your expression to see info on specific elements 
* detailed results: roll over a match to see details & view group info below 
* built in regex guide: double click entries to insert them into your expression 
* online & desktop: regexr.com or download the desktop version for Mac, Windows, or Linux 
* save your expressions: My Saved expressions are saved locally 
* search Comm https://google.us.edi?34535/534534?dfg=g&fg unity expressions and add your own 
* create Share Links to send your expressions to co-workers or link to them on Twitter or your blog [ex. http://RegExr.com?2rjl6] 

Built by gskinner.com with Flex 3 [adobe.com/go/flex] and Spelling Plus Library for text highlighting [gskinner.com/products/spl].`);

    expect(chat?.messages).toHaveLength(7);
    expect(chat?.messages[6]).toMatchObject({
      kind: "plain",
      username: "나",
      date: "2021-12-30",
      time: "22:06",
    });
    expect(chat?.messages[6]?.kind === "plain" && chat.messages[6].text).toContain(
      "https://google.us.edi?34535/534534?dfg=g&fg"
    );
  });

  test("keeps date-like lines inside a message as message text", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 오후 3:20
2022년 1월 10일 오후 3:20, 수아 : 공지
2022년 3월 1일 오후 3시 모임
장소는 미정
2022년 1월 10일 오후 3:25, 나 : ㅎㅇ`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2022-01-10" },
      {
        kind: "plain",
        username: "수아",
        date: "2022-01-10",
        time: "15:20",
        text: "공지\n2022년 3월 1일 오후 3시 모임\n장소는 미정",
      },
      {
        kind: "plain",
        username: "나",
        date: "2022-01-10",
        time: "15:25",
        text: "ㅎㅇ",
      },
    ]);
  });

  test("takes the date from the message line when no separator precedes it", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 오후 3:20
2022년 1월 10일 오후 3:20, 수아 : ㅎㅇ
2022년 1월 11일 오전 9:00, 나 : 반가워`);

    expect(chat?.messages.slice(2)).toEqual([
      { kind: "date-header", date: "2022-01-11" },
      {
        kind: "plain",
        username: "나",
        date: "2022-01-11",
        time: "09:00",
        text: "반가워",
      },
    ]);
  });

  test("keeps blank lines inside a message but not the one before a separator", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 오후 3:20
2022년 1월 10일 오후 3:20, 수아 : ㅎㅇ

반가워

2022년 1월 11일 오전 9:00
2022년 1월 11일 오전 9:00, 나 : ㅎㅇ
`);

    expect(chat?.messages.map((m) => m.kind === "plain" && m.text)).toEqual([
      false,
      "ㅎㅇ\n\n반가워",
      false,
      "ㅎㅇ",
    ]);
  });

  test("parses messages containing a Unicode line separator", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 오후 3:20
2022년 1월 10일 오후 3:20, 수아 : ㅎㅇ
2022년 1월 10일 오후 3:21, 나 : 반가워\u2028ㅎㅎ`);

    expect(chat?.messages[2]).toMatchObject({
      username: "나",
      text: "반가워\u2028ㅎㅎ",
    });
  });
});

describe("parseMobile: iOS", () => {
  test("parses room names ending with 님과", () => {
    const chat = parseMobile(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 수요일
오후 8:36, 테스트 : ㅎㅇ`);

    expect(chat?.roomName).toBe("테스트");
  });

  test("removes UTF-8 BOM from English export titles", () => {
    const chat = parseMobile(`﻿Talk_2026.4.25 10:20-1.txt
Date Saved : Apr 25, 2026 at 10:38


Wednesday, December 31, 2014
Dec 31, 2014 at 19:12, 테스트 : hello`);

    expect(chat?.roomName).toBe("Talk_2026.4.25 10:20-1.txt");
  });

  test("parses messages, notifications, multiline text, and repeated dates", () => {
    const chat = parseMobile(`팀 채팅방 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 수요일
오전 12:05,  : 시스템 알림
오후 8:36, 테스트 : ㅎㅇ
이어지는 줄
오후 8:37, 나 : 반가워
오후 8:38, 테스트님이 나갔습니다.

2021년 12월 29일 수요일
오후 8:39, 테스트 : 다시 말함
2021년 12월 30일 목요일
오전 12:00, 나 : 다음날`);

    expect(chat).toEqual({
      roomName: "팀 채팅방",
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
          time: "00:05",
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
          kind: "plain",
          username: "나",
          date: "2021-12-29",
          time: "20:37",
          text: "반가워",
        },
        {
          kind: "notification",
          date: "2021-12-29",
          text: "테스트님이 나갔습니다.",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:39",
          text: "다시 말함",
        },
        {
          kind: "date-header",
          date: "2021-12-30",
        },
        {
          kind: "plain",
          username: "나",
          date: "2021-12-30",
          time: "00:00",
          text: "다음날",
        },
      ],
    });
  });

  test("parses Korean iOS message lines with dot-form dates", () => {
    const chat = parseMobile(`P2 님과 카카오톡 대화
저장한 날짜 : 2019. 7. 30. 오전 11:02


2019년 7월 30일 화요일
2019. 7. 30. 오전 10:22, P1 : 부먹? 찍먹?
2019. 7. 30. 오후 12:23, P2 : 전 솔직히 둘다 좋아해요`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2019-07-30" },
      {
        kind: "plain",
        username: "P1",
        date: "2019-07-30",
        time: "10:22",
        text: "부먹? 찍먹?",
      },
      {
        kind: "plain",
        username: "P2",
        date: "2019-07-30",
        time: "12:23",
        text: "전 솔직히 둘다 좋아해요",
      },
    ]);
  });

  test("parses English iOS date headers, messages, and notifications", () => {
    const chat = parseMobile(`Talk_2026.4.25 10:20-1.txt
Date Saved : Apr 25, 2026 at 10:38


Wednesday, December 31, 2014
Dec 31, 2014 at 19:12: 테스트 invited iPad .
Dec 31, 2014 at 19:12, 테스트 : hello
continued line

Tuesday, February 17, 2015
Feb 17, 2015 at 21:00, iPad : Photo
Feb 17, 2015 at 21:01: iPad left this chatroom.`);

    expect(chat).toEqual({
      roomName: "Talk_2026.4.25 10:20-1.txt",
      users: ["iPad", "테스트"],
      messages: [
        {
          kind: "date-header",
          date: "2014-12-31",
        },
        {
          kind: "notification",
          date: "2014-12-31",
          text: "테스트 invited iPad .",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2014-12-31",
          time: "19:12",
          text: "hello\ncontinued line",
        },
        {
          kind: "date-header",
          date: "2015-02-17",
        },
        {
          kind: "plain",
          username: "iPad",
          date: "2015-02-17",
          time: "21:00",
          text: "Photo",
        },
        {
          kind: "notification",
          date: "2015-02-17",
          text: "iPad left this chatroom.",
        },
      ],
    });
  });

  test("keeps colons in Korean iOS message text out of usernames", () => {
    const chat = parseMobile(`팀 채팅방 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2023년 3월 24일 금요일
오전 9:00, 테스트 : Day 1 : https://example.com/one
Day 2 : https://example.com/two`);

    expect(chat?.users).toEqual(["테스트"]);
    expect(chat?.messages[1]).toEqual({
      kind: "plain",
      username: "테스트",
      date: "2023-03-24",
      time: "09:00",
      text: "Day 1 : https://example.com/one\nDay 2 : https://example.com/two",
    });
  });

  test("keeps colons in English iOS message text out of usernames", () => {
    const chat = parseMobile(`Talk_2026.4.25 10:20-1.txt
Date Saved : Apr 25, 2026 at 10:38


Friday, March 24, 2023
Mar 24, 2023 at 09:00, 테스트 : Day 1 : https://www.youtube.com/playlist?list=one
Day 2 : https://www.youtube.com/playlist?list=two`);

    expect(chat?.users).toEqual(["테스트"]);
    expect(chat?.messages[1]).toEqual({
      kind: "plain",
      username: "테스트",
      date: "2023-03-24",
      time: "09:00",
      text: "Day 1 : https://www.youtube.com/playlist?list=one\nDay 2 : https://www.youtube.com/playlist?list=two",
    });
  });

  test("ignores unmatched leading lines before the first plain message", () => {
    const chat = parseMobile(`팀 채팅방 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


알 수 없는 줄

2021년 12월 29일 수요일
broken line
오후 8:37, 테스트 : 이후 메시지`);

    expect(chat).toEqual({
      roomName: "팀 채팅방",
      users: ["테스트"],
      messages: [
        {
          kind: "date-header",
          date: "2021-12-29",
        },
        {
          kind: "plain",
          username: "테스트",
          date: "2021-12-29",
          time: "20:37",
          text: "이후 메시지",
        },
      ],
    });
  });

  test("keeps date-like lines inside a message as message text", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 월요일
오후 3:20, 수아 : 공지
2022년 3월 1일 오후 3시 모임

장소는 미정
오후 3:25, 나 : ㅎㅇ`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2022-01-10" },
      {
        kind: "plain",
        username: "수아",
        date: "2022-01-10",
        time: "15:20",
        text: "공지\n2022년 3월 1일 오후 3시 모임\n\n장소는 미정",
      },
      {
        kind: "plain",
        username: "나",
        date: "2022-01-10",
        time: "15:25",
        text: "ㅎㅇ",
      },
    ]);
  });

  test("parses dot-form notifications", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2019. 7. 30. 오전 11:02


2019년 7월 30일 화요일
2019. 7. 30. 오전 10:20, 수아님이 나님을 초대했습니다.
2019. 7. 30. 오전 10:22, 수아 : ㅎㅇ`);

    expect(chat?.messages).toEqual([
      { kind: "date-header", date: "2019-07-30" },
      {
        kind: "notification",
        date: "2019-07-30",
        text: "수아님이 나님을 초대했습니다.",
      },
      {
        kind: "plain",
        username: "수아",
        date: "2019-07-30",
        time: "10:22",
        text: "ㅎㅇ",
      },
    ]);
  });
});

describe("parseMobile: export variants", () => {
  const NNBSP = "\u202F";

  test.each([
    {
      name: "Android, Korean",
      title: "테스트방 3 카카오톡 대화",
      separator: "2022년 1월 10일 오후 3:20",
      stamp: "2022년 1월 10일 오후 3:20",
      notice: ", ",
    },
    {
      name: "Android, Korean, 2012",
      title: "테스트방 카카오톡 대화",
      separator: "오후 3:20, 2022년 1월 10일",
      stamp: "오후 3:20, 2022년 1월 10일",
      notice: ", ",
    },
    {
      name: "Android, English, 2015",
      title: "KakaoTalk Chats with 테스트방 (3)",
      separator: "3:20pm, January 10, 2022",
      stamp: "3:20pm, January 10, 2022",
      notice: ", ",
    },
    {
      name: "Android, English, 2020",
      title: "KakaoTalk Chats with 테스트방",
      separator: "January 10, 2022, 3:20 PM",
      stamp: "January 10, 2022, 3:20 PM",
      notice: ", ",
    },
    {
      name: "Android, English, recent",
      title: "KakaoTalk Chats 테스트방 (3)",
      separator: `January 10, 2022 at 3:20${NNBSP}PM`,
      stamp: `January 10, 2022 at 3:20${NNBSP}PM`,
      notice: ", ",
    },
    {
      name: "iOS, Korean",
      title: "테스트방 (3명)과 카카오톡 대화-1.txt",
      separator: "2022년 1월 10일 월요일",
      stamp: "2022. 1. 10. 오후 3:20",
      notice: ": ",
    },
    {
      name: "iOS, Korean, 24-hour",
      title: "테스트방 님과 카카오톡 대화",
      separator: "2022년 1월 10일 월요일",
      stamp: "2022. 1. 10. 15:20",
      notice: ": ",
    },
    {
      name: "iOS, English, 2015",
      title: "KakaoTalk Chats with 테스트방 (3 people)-1.txt",
      separator: "Monday, January 10, 2022",
      stamp: "Jan 10, 2022, 3:20 PM",
      notice: ": ",
    },
    {
      name: "iOS, English, 2021, 24-hour",
      title: "테스트방",
      separator: "Monday, January 10, 2022",
      stamp: "Jan 10, 2022 15:20",
      notice: ": ",
    },
    {
      name: "iOS, English, 2023",
      title: "테스트방",
      separator: "Monday, January 10, 2022",
      stamp: "Jan 10, 2022 3:20 PM",
      notice: ": ",
    },
    {
      name: "iOS, English, recent",
      title: "테스트방",
      separator: "Monday, January 10, 2022",
      stamp: `Jan 10, 2022 at 3:20${NNBSP}PM`,
      notice: ": ",
    },
    {
      name: "mobile, Korean, ISO date",
      title: "테스트방",
      separator: "2022년 1월 10일 월요일",
      stamp: "2022-01-10 오후 3:20",
      notice: ": ",
    },
  ])("parses $name", ({ title, separator, stamp, notice }) => {
    // Opens with a notice, as rooms do: the format must be recognized from it too.
    const chat = parseMobile(
      [
        `\uFEFF${title}`,
        "저장한 날짜 : 무시되는 줄",
        "",
        "",
        separator,
        `${stamp}${notice}수아님이 들어왔습니다.`,
        `${stamp}, 수아 : ㅎㅇ`,
        "이어지는 줄",
        "메시지가 삭제되었습니다.",
        `${stamp}, 나 : 시간 : 반가워`,
        "",
      ].join("\r\n")
    );

    const date = "2022-01-10";
    expect(chat?.roomName).toMatch(/^테스트방( 3)?$/);
    expect(chat?.users).toEqual(["나", "수아"]);
    expect(chat?.messages).toEqual([
      { kind: "date-header", date },
      { kind: "notification", date, text: "수아님이 들어왔습니다." },
      {
        kind: "plain",
        username: "수아",
        date,
        time: "15:20",
        text: "ㅎㅇ\n이어지는 줄",
      },
      { kind: "notification", date, text: "메시지가 삭제되었습니다." },
      {
        kind: "plain",
        username: "나",
        date,
        time: "15:20",
        text: "시간 : 반가워",
      },
    ]);
  });

  test("keeps a bare time in a message of an export without dated lines", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 월요일
오후 3:20, 수아 : 몇 시?
오후 3:00
오후 3:25, 나 : ㅎㅇ`);

    expect(chat?.messages[1]).toMatchObject({ text: "몇 시?\n오후 3:00" });
  });

  test("returns null when no line carries a known timestamp", () => {
    expect(parseMobile("one\ntwo\nthree\nfour\nfive\nsix")).toBeNull();
  });

  test.each([
    {
      name: "Android",
      separator: "2022년 1월 10일 오후 3:20",
      stamp: "2022년 1월 10일 오후 3:20",
      typed: "2022년 3월 1일 오후 3:00",
    },
    {
      name: "iOS",
      separator: "2022년 1월 10일 월요일",
      stamp: "2022. 1. 10. 오후 3:20",
      typed: "2022년 3월 1일 화요일",
    },
    {
      name: "iOS without dated lines",
      separator: "2022년 1월 10일 월요일",
      stamp: "오후 3:20",
      typed: "2022년 3월 1일 화요일",
    },
  ])(
    "keeps a typed date that looks exactly like a separator: $name",
    ({ separator, stamp, typed }) => {
      const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40

${separator}
메시지가 삭제되었습니다.
${stamp}, 수아 : 공지
${typed}
장소는 미정
${stamp}, 나 : ㅎㅇ`);

      expect(chat?.messages).toMatchObject([
        { kind: "date-header", date: "2022-01-10" },
        { kind: "notification", date: "2022-01-10" },
        { username: "수아", text: `공지\n${typed}\n장소는 미정` },
        { username: "나", date: "2022-01-10" },
      ]);
    }
  );

  test("keeps a typed date at the very end of the file", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40

2022년 1월 10일 월요일
오후 3:20, 수아 : 공지
2022년 3월 1일 화요일`);

    expect(chat?.messages).toHaveLength(2);
    expect(chat?.messages[1]).toMatchObject({
      text: "공지\n2022년 3월 1일 화요일",
    });
  });

  test("recognizes the 2012 format next to a time-like line in a message", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 오전 12:09, 2012년 4월 4일

오후 3:20, 2012년 1월 10일
오후 3:20, 2012년 1월 10일, 수아 : 약속
오후 3:00, 강남역`);

    expect(chat?.users).toEqual(["수아"]);
    expect(chat?.messages[1]).toMatchObject({
      date: "2012-01-10",
      text: "약속\n오후 3:00, 강남역",
    });
  });

  test.each([
    {
      name: "Android",
      days: ["2022년 1월 10일 오후 3:20", "2022년 1월 11일 오후 1:00"],
      stamp: "2022년 1월 10일 오후 3:20",
    },
    {
      name: "iOS",
      days: ["2022년 1월 10일 월요일", "2022년 1월 11일 화요일"],
      stamp: "2022. 1. 10. 오후 3:20",
    },
    {
      name: "iOS without dated lines",
      days: ["2022년 1월 10일 월요일", "2022년 1월 11일 화요일"],
      stamp: "오후 3:20",
    },
  ])("keeps a day with only a deleted message: $name", ({ days, stamp }) => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 12일 오후 4:40

${days[0]}
${stamp}, 수아 : ㅎㅇ

${days[1]}
메시지가 삭제되었습니다.`);

    expect(chat?.messages.slice(1)).toMatchObject([
      { username: "수아", text: "ㅎㅇ" },
      { kind: "date-header", date: "2022-01-11" },
      { kind: "notification", date: "2022-01-11" },
    ]);
  });

  test("keeps text after a typed date even if the next entry is on that date", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 12일 오후 4:40

2022년 1월 10일 월요일
2022. 1. 10. 오후 3:20, 수아 : 공지
2022년 1월 11일 화요일
장소는 미정

2022년 1월 11일 화요일
2022. 1. 11. 오후 3:20, 나 : ㅎㅇ`);

    expect(chat?.messages).toMatchObject([
      { kind: "date-header", date: "2022-01-10" },
      { text: "공지\n2022년 1월 11일 화요일\n장소는 미정" },
      { kind: "date-header", date: "2022-01-11" },
      { username: "나" },
    ]);
  });

  test("accepts a blank line between a separator and its first entry", () => {
    const chat = parseMobile(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 12일 오후 4:40

2022년 1월 10일 월요일

오후 3:20, 수아 : ㅎㅇ`);

    expect(chat?.messages).toMatchObject([
      { kind: "date-header", date: "2022-01-10" },
      { username: "수아", date: "2022-01-10" },
    ]);
  });
});
