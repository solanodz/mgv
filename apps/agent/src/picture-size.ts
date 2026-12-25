// How large a picture is, as a browser shows it, from its first bytes.

type Size = { w: number; h: number };

/** A photo from a phone is often stored lying down, with a note that says how to turn it. */
function turned(exif: Buffer): boolean {
  if (exif.toString("latin1", 0, 6) !== "Exif\0\0") return false;
  const t = exif.subarray(6);
  const little = t.toString("latin1", 0, 2) === "II";
  const u16 = (at: number) => (little ? t.readUInt16LE(at) : t.readUInt16BE(at));
  const first = little ? t.readUInt32LE(4) : t.readUInt32BE(4);
  for (let i = 0; i < u16(first); i++) {
    const at = first + 2 + i * 12;
    if (u16(at) === 0x0112) return u16(at + 8) >= 5;
  }
  return false;
}

function jpeg(b: Buffer): Size | null {
  let lying = false;
  for (let at = 2; at + 9 < b.length;) {
    if (b[at] !== 0xff) return null;
    const mark = b[at + 1] ?? 0;
    if (mark === 0xff) {
      at++;
      continue;
    }
    const long = b.readUInt16BE(at + 2);
    if (mark === 0xe1) {
      try {
        lying ||= turned(b.subarray(at + 4, at + 2 + long));
      } catch {
        // A note cut short says nothing.
      }
    }
    // Every frame header but the tables that share its range.
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) {
      const h = b.readUInt16BE(at + 5);
      const w = b.readUInt16BE(at + 7);
      return lying ? { w: h, h: w } : { w, h };
    }
    at += 2 + long;
  }
  return null;
}

function webp(b: Buffer): Size | null {
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind !== "VP8L") return null;
  const bits = b.readUInt32LE(21);
  return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
}

/** The size of a PNG, JPEG, GIF or WebP; null for anything else, whatever its name says. */
export function sizeOf(b: Buffer): Size | null {
  try {
    const size = b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
      ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
      : b.readUInt16BE(0) === 0xffd8
        ? jpeg(b)
        : b.toString("latin1", 0, 3) === "GIF"
          ? { w: b.readUInt16LE(6), h: b.readUInt16LE(8) }
          : b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP"
            ? webp(b)
            : null;
    return size && size.w > 0 && size.h > 0 ? size : null;
  } catch {
    return null;
  }
}
