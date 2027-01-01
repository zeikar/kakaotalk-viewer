import { act, renderHook } from "@testing-library/preact";
import { describe, expect, test, vi } from "vitest";
import type { Message } from "../types";
import {
  findNearestMatchPosition,
  useSearchNavigation,
} from "./use-search-navigation";

const plain = (text: string, username: string): Message => ({
  kind: "plain",
  username,
  date: "2024-01-01",
  time: "12:00",
  text,
});

const messages: Message[] = [
  plain("ㅎㅇ", "나"),
  plain("반가워", "수아"),
  plain("다시 ㅎㅇ", "나"),
  plain("다음에 봐", "수아"),
];

describe("findNearestMatchPosition", () => {
  test("returns the position of the match closest to the anchor index", () => {
    expect(findNearestMatchPosition([0, 4, 8], 5)).toBe(1);
    expect(findNearestMatchPosition([0, 4, 8], 7)).toBe(2);
  });

  test("returns 0 when there are no matches", () => {
    expect(findNearestMatchPosition([], 5)).toBe(0);
  });
});

describe("useSearchNavigation", () => {
  test("searches text, scrolls to matches, and wraps prev/next", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.setSearchQuery("ㅎㅇ"));
    expect(result.current.matches).toEqual([0, 2]);
    expect(result.current.currentMatchIdx).toBe(0);
    expect(scrollToIndex).toHaveBeenLastCalledWith(0);

    act(() => result.current.handlePrev());
    expect(result.current.currentMatchIdx).toBe(1);
    expect(scrollToIndex).toHaveBeenLastCalledWith(2);

    act(() => result.current.handleNext());
    expect(result.current.currentMatchIdx).toBe(0);
    expect(scrollToIndex).toHaveBeenLastCalledWith(0);
  });

  test("selectUser opens search and starts at the first user match", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.selectUser("수아"));

    expect(result.current.searchOpen).toBe(true);
    expect(result.current.userFilter).toBe("수아");
    expect(result.current.currentMatchIdx).toBe(0);
    expect(result.current.matches).toEqual([1, 3]);
    expect(scrollToIndex).toHaveBeenLastCalledWith(1);
  });

  test("selectUserFromMessage starts near the clicked message index", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.selectUserFromMessage("수아", 3));

    expect(result.current.searchOpen).toBe(true);
    expect(result.current.userFilter).toBe("수아");
    expect(result.current.currentMatchIdx).toBe(1);
    expect(result.current.matches).toEqual([1, 3]);
    expect(scrollToIndex).toHaveBeenLastCalledWith(3);
  });

  test("selectUserFromMessage respects the current query", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.setSearchQuery("반가워"));
    act(() => result.current.selectUserFromMessage("수아", 3));

    expect(result.current.searchQuery).toBe("반가워");
    expect(result.current.matches).toEqual([1]);
    expect(result.current.currentMatchIdx).toBe(0);
    expect(scrollToIndex).toHaveBeenLastCalledWith(1);
  });

  test("closeSearch clears query, user filter, and match index", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.selectUser("수아"));
    act(() => result.current.setSearchQuery("반가워"));
    act(() => result.current.closeSearch());

    expect(result.current.searchOpen).toBe(false);
    expect(result.current.searchQuery).toBe("");
    expect(result.current.userFilter).toBeNull();
    expect(result.current.currentMatchIdx).toBe(0);
    expect(result.current.matches).toEqual([]);
  });

  test("starts at the match nearest to what is on screen", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 3 })
    );

    act(() => result.current.setSearchQuery("ㅎㅇ"));
    expect(result.current.currentMatchIdx).toBe(1);
    expect(scrollToIndex.mock.calls).toEqual([[2]]);

    act(() => result.current.selectUser("수아"));
    act(() => result.current.setSearchQuery(""));
    expect(result.current.currentMatchIdx).toBe(1);
    expect(scrollToIndex).toHaveBeenLastCalledWith(3);
  });

  test("keeps the position valid when a query follows two picks of one user", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.selectUserFromMessage("수아", 1));
    act(() => result.current.selectUserFromMessage("수아", 3));
    expect(result.current.currentMatchIdx).toBe(1);

    act(() => result.current.setSearchQuery("반가워"));
    expect(result.current.matches).toEqual([1]);
    expect(result.current.currentMatchIdx).toBe(0);
    expect(scrollToIndex).toHaveBeenLastCalledWith(1);
  });

  test("scrolls once when the query changes after moving to another match", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useSearchNavigation({ messages, scrollToIndex, getVisibleIndex: () => 0 })
    );

    act(() => result.current.setSearchQuery("ㅎㅇ"));
    act(() => result.current.handleNext());
    scrollToIndex.mockClear();
    act(() => result.current.setSearchQuery("다"));

    expect(result.current.matches).toEqual([2, 3]);
    expect(scrollToIndex.mock.calls).toEqual([[2]]);
  });

  test("measures a whole typed word from where typing began", () => {
    let visible = 3;
    const chat = ["하이", "ㅎㅎ", "ㅋㅋ", "하이"].map((t) => plain(t, "나"));
    const { result } = renderHook(() =>
      useSearchNavigation({
        messages: chat,
        scrollToIndex: (index) => {
          visible = index;
        },
        getVisibleIndex: () => visible,
      })
    );

    act(() => result.current.setSearchQuery("ㅎ"));
    expect(visible).toBe(1);
    act(() => result.current.setSearchQuery("하이"));
    expect(visible).toBe(3);

    act(() => result.current.handlePrev());
    expect(visible).toBe(0);
    act(() => result.current.setSearchQuery("하이"));
    expect(visible).toBe(0);
    act(() => result.current.setSearchQuery("하"));
    expect(visible).toBe(0);
  });
});
