export async function readFile(file: File): Promise<string> {
  return decodeText(await file.arrayBuffer());
}

function decodeText(buffer: ArrayBuffer): string {
  const [b0, b1] = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (b0 === 0xff && b1 === 0xfe) return new TextDecoder("utf-16le").decode(buffer);
  if (b0 === 0xfe && b1 === 0xff) return new TextDecoder("utf-16be").decode(buffer);

  // Files saved in the old Korean Windows encoding aren't valid UTF-8.
  for (const encoding of ["utf-8", "euc-kr"]) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(buffer);
    } catch {
      // Not this encoding; try the next one.
    }
  }

  // A few broken bytes shouldn't keep the rest of the chat from opening.
  return new TextDecoder().decode(buffer);
}
