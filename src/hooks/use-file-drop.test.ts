import { act, renderHook } from "@testing-library/preact";
import { describe, expect, test, vi } from "vitest";
import { useFileDrop } from "./use-file-drop";

function drag(
  type: string,
  types: string[],
  files: File[] = [],
  relatedTarget: Element | null = null
) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { dataTransfer: { types, files }, relatedTarget });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

describe("useFileDrop", () => {
  test("opens a dropped file instead of letting the browser navigate to it", () => {
    const onFile = vi.fn();
    const { result } = renderHook(() => useFileDrop(onFile));
    const file = new File(["chat"], "chat.txt");

    expect(drag("dragover", ["Files"]).defaultPrevented).toBe(true);
    expect(result.current).toBe(true);

    expect(drag("drop", ["Files"], [file]).defaultPrevented).toBe(true);
    expect(result.current).toBe(false);
    expect(onFile).toHaveBeenCalledWith(file);
  });

  test("stops when the file leaves the window", () => {
    const { result } = renderHook(() => useFileDrop(() => {}));
    drag("dragover", ["Files"]);
    drag("dragleave", ["Files"], [], document.body);
    expect(result.current).toBe(true);
    drag("dragleave", ["Files"]);
    expect(result.current).toBe(false);
  });

  test("leaves dragged text alone", () => {
    const onFile = vi.fn();
    const { result } = renderHook(() => useFileDrop(onFile));
    expect(drag("dragover", ["text/plain"]).defaultPrevented).toBe(false);
    expect(drag("drop", ["text/plain"]).defaultPrevented).toBe(false);
    expect(result.current).toBe(false);
    expect(onFile).not.toHaveBeenCalled();
  });
});
