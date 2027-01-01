import { describe, expect, test } from "vitest";
import { readFile } from "./read-file";

const fileOf = (...bytes: number[]) =>
  new File([new Uint8Array(bytes)], "test.txt");

describe("readFile", () => {
  test("reads UTF-8 and drops its BOM", async () => {
    await expect(readFile(new File(["\uFEFFㅎㅇ"], "test.txt"))).resolves.toBe(
      "ㅎㅇ"
    );
  });

  test("reads UTF-16 by its BOM", async () => {
    await expect(readFile(fileOf(0xff, 0xfe, 0x98, 0xb0))).resolves.toBe("나");
    await expect(readFile(fileOf(0xfe, 0xff, 0xb0, 0x98))).resolves.toBe("나");
  });

  test("reads CP949", async () => {
    await expect(readFile(fileOf(0xb3, 0xaa))).resolves.toBe("나");
  });

  test("keeps the readable part when no encoding fits", async () => {
    await expect(readFile(fileOf(0x61, 0xff, 0x62))).resolves.toBe("a\uFFFDb");
  });

  test("reads an empty file", async () => {
    await expect(readFile(fileOf())).resolves.toBe("");
  });

  test("rejects when the file can't be read", async () => {
    const error = new Error("read failed");
    const file = fileOf();
    file.arrayBuffer = () => Promise.reject(error);
    await expect(readFile(file)).rejects.toBe(error);
  });
});
