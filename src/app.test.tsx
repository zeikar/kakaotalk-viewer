import { act, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "./app";
import type { Message } from "./types";

// The real list only renders rows once the browser has laid it out.
vi.mock("./components/message-list", () => ({
  MessageList: (props: {
    messages: Message[];
    onSelectOwner: (name: string) => void;
  }) => (
    <ul>
      {props.messages.map((message, i) => (
        <li key={i}>
          {message.kind === "plain" && message.text}
          {message.kind === "select" &&
            message.options.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => props.onSelectOwner(name)}
              >
                {`나는 ${name}`}
              </button>
            ))}
        </li>
      ))}
    </ul>
  ),
}));

const chatFile = (name: string, username: string, text: string) =>
  new File(
    [
      `테스트방 님과 카카오톡 대화
저장한 날짜 : 2022-01-11 16:40:00

--------------- 2022년 1월 10일 월요일 ---------------
[${username}] [오후 8:36] ${text}`,
    ],
    name
  );

function drop(file: File) {
  const event = new Event("drop", { cancelable: true });
  Object.assign(event, { dataTransfer: { types: ["Files"], files: [file] } });
  act(() => {
    window.dispatchEvent(event);
  });
}

async function openChat() {
  render(<App />);
  drop(chatFile("a.txt", "수아", "ㅎㅇ"));
  fireEvent.click(await screen.findByRole("button", { name: "나는 수아" }));
  expect(screen.getByText("ㅎㅇ")).toBeInTheDocument();
}

describe("App", () => {
  beforeEach(() => {
    window.alert = vi.fn();
  });
  afterEach(() => {
    delete window["ga-disable-G-TL9N5ZKRN2"];
  });

  test("turns analytics off when a file is dropped", () => {
    render(<App />);
    expect(window["ga-disable-G-TL9N5ZKRN2"]).toBeUndefined();
    drop(chatFile("a.txt", "수아", "ㅎㅇ"));
    expect(window["ga-disable-G-TL9N5ZKRN2"]).toBe(true);
  });

  test("keeps the open chat when an unsupported file is dropped", async () => {
    await openChat();
    drop(new File(["not a chat"], "photo.png"));

    await waitFor(() => expect(window.alert).toHaveBeenCalledOnce());
    expect(screen.getByText("ㅎㅇ")).toBeInTheDocument();
    expect(screen.getByText("a.txt")).toBeInTheDocument();
  });

  test("replaces the open chat once the new file is read", async () => {
    await openChat();
    drop(chatFile("b.txt", "지민", "반가워"));

    fireEvent.click(await screen.findByRole("button", { name: "나는 지민" }));
    expect(screen.getByText("반가워")).toBeInTheDocument();
    expect(screen.queryByText("ㅎㅇ")).toBeNull();
    expect(screen.getByText("b.txt")).toBeInTheDocument();
  });

  test("only the last of two files dropped in a row is opened", async () => {
    render(<App />);
    const slow = chatFile("a.txt", "수아", "ㅎㅇ");
    let finish = () => {};
    const buffer = await slow.arrayBuffer();
    slow.arrayBuffer = () =>
      new Promise((resolve) => {
        finish = () => resolve(buffer);
      });

    drop(slow);
    drop(chatFile("b.txt", "지민", "반가워"));
    await screen.findByRole("button", { name: "나는 지민" });
    await act(async () => finish());

    expect(screen.queryByRole("button", { name: "나는 수아" })).toBeNull();
  });

  test("Escape closes the menu, but not while a syllable is being typed", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "메뉴 열기" }));
    const menu = document.querySelector("aside")!;
    expect(menu.inert).toBe(false);

    fireEvent.keyDown(window, { key: "Escape", isComposing: true });
    expect(menu.inert).toBe(false);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menu.inert).toBe(true);
  });
});
