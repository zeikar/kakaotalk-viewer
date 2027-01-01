import { describe, expect, test } from "vitest";
import { parseKakaoTalkText } from ".";

describe("parseKakaoTalkText", () => {
  test("dispatches Mac CSV exports", () => {
    const chat = parseKakaoTalkText(`Date,User,Message
2021-12-29 20:36:00,"테스트","ㅎㅇ"`);

    expect(chat?.roomName).toBe("테스트");
  });

  test("dispatches Windows exports", () => {
    const chat = parseKakaoTalkText(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17

--------------- 2021년 12월 29일 수요일 ---------------
[테스트] [20:36] ㅎㅇ`);

    expect(chat?.messages[1]).toMatchObject({
      kind: "plain",
      username: "테스트",
      time: "20:36",
    });
  });

  test("dispatches Windows exports with an extra blank line", () => {
    const chat = parseKakaoTalkText(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


--------------- 2021년 12월 29일 수요일 ---------------
[테스트] [20:36] ㅎㅇ`);

    expect(chat?.messages[1]).toMatchObject({ username: "테스트" });
  });

  test("dispatches Android exports by default", () => {
    const chat = parseKakaoTalkText(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 오후 8:36
2021년 12월 29일 오후 8:36, 테스트 : ㅎㅇ`);

    expect(chat?.messages[1]).toMatchObject({
      kind: "plain",
      username: "테스트",
      time: "20:36",
    });
  });

  test("dispatches iOS exports", () => {
    const chat = parseKakaoTalkText(`테스트 님과 카카오톡 대화
저장한 날짜 : 2021년 12월 18일 오후 7:17


2021년 12월 29일 수요일
오후 8:36, 테스트 : ㅎㅇ`);

    expect(chat?.messages[1]).toMatchObject({
      kind: "plain",
      username: "테스트",
      time: "20:36",
    });
  });

  test("does not mistake an Android message's time-like line for an iOS export", () => {
    const chat = parseKakaoTalkText(`테스트방 카카오톡 대화
저장한 날짜 : 2022년 1월 11일 오후 4:40


2022년 1월 10일 오후 3:20
2022년 1월 10일 오후 3:20, 수아 : 약속
오후 3:00, 강남역
2022년 1월 10일 오후 3:25, 나 : ㅎㅇ`);

    expect(chat?.users).toEqual(["나", "수아"]);
    expect(chat?.messages[1]).toMatchObject({
      username: "수아",
      text: "약속\n오후 3:00, 강남역",
    });
  });
});
