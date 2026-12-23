// The weight range a variable font file covers, read from its fvar table. A page often declares
// a variable face with a single weight (or none) and then sets text at 465 or 520: the range is
// what tells a film which weights it really has.
import { brotliDecompressSync, inflateSync } from "node:zlib";

type Table = { tag: string; data: () => Buffer };

/** The wght axis of a TTF, OTF, WOFF or WOFF2 file, or null for a static font. */
export function weightRange(file: Buffer): [number, number] | null {
  const fvar = tables(file).find((t) => t.tag === "fvar");
  if (!fvar) return null;
  const d = fvar.data();
  const axesOffset = d.readUInt16BE(4);
  const count = d.readUInt16BE(8);
  const size = d.readUInt16BE(10);
  for (let i = 0; i < count; i++) {
    const o = axesOffset + i * size;
    if (d.toString("latin1", o, o + 4) !== "wght") continue;
    const fixed = (at: number) => d.readInt32BE(at) / 65536;
    return [Math.round(fixed(o + 4)), Math.round(fixed(o + 12))];
  }
  return null;
}

function tables(file: Buffer): Table[] {
  const sig = file.toString("latin1", 0, 4);
  try {
    if (sig === "wOF2") return woff2(file);
    if (sig === "wOFF") return woff(file);
    return sfnt(file);
  } catch {
    return [];
  }
}

function sfnt(file: Buffer): Table[] {
  const n = file.readUInt16BE(4);
  return Array.from({ length: n }, (_, i) => {
    const o = 12 + i * 16;
    const offset = file.readUInt32BE(o + 8);
    const length = file.readUInt32BE(o + 12);
    return {
      tag: file.toString("latin1", o, o + 4),
      data: () => file.subarray(offset, offset + length),
    };
  });
}

function woff(file: Buffer): Table[] {
  const n = file.readUInt16BE(12);
  return Array.from({ length: n }, (_, i) => {
    const o = 44 + i * 20;
    const offset = file.readUInt32BE(o + 4);
    const comp = file.readUInt32BE(o + 8);
    const orig = file.readUInt32BE(o + 12);
    return {
      tag: file.toString("latin1", o, o + 4),
      data: () => {
        const raw = file.subarray(offset, offset + comp);
        return comp < orig ? inflateSync(raw) : raw;
      },
    };
  });
}

// WOFF2's known table tags, by the index its directory stores (fvar is 47).
const KNOWN = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt_",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF_",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG_",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill",
].map((t) => t.replace("_", " "));

function woff2(file: Buffer): Table[] {
  const n = file.readUInt16BE(12);
  const compressed = file.readUInt32BE(20);
  let p = 48;
  const base128 = () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const b = file.readUInt8(p++);
      v = v * 128 + (b & 0x7f);
      if (!(b & 0x80)) return v;
    }
    return v;
  };
  const dir: { tag: string; length: number }[] = [];
  for (let i = 0; i < n; i++) {
    const flags = file.readUInt8(p++);
    const index = flags & 0x3f;
    let tag = KNOWN[index] ?? "";
    if (index === 63) {
      tag = file.toString("latin1", p, p + 4);
      p += 4;
    }
    const orig = base128();
    const version = flags >> 6;
    // glyf and loca carry a transformed length unless their version says they are untouched.
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    const length = transformed ? base128() : orig;
    dir.push({ tag, length });
  }
  let stream: Buffer | null = null;
  const data = () => (stream ??= brotliDecompressSync(file.subarray(p, p + compressed)));
  let offset = 0;
  return dir.map((t) => {
    const at = offset;
    offset += t.length;
    return { tag: t.tag, data: () => data().subarray(at, at + t.length) };
  });
}

/** How many of `points` a face's unicode-range has: "U+0400-045F, U+4??". */
export function covered(range: string, points: Iterable<number>): number {
  const spans = range.split(",").map((r) => {
    const [from = "", to = from] = r.trim().replace(/^u\+/i, "").split("-");
    return [parseInt(from.replace(/\?/g, "0"), 16), parseInt(to.replace(/\?/g, "f"), 16)] as const;
  });
  let n = 0;
  for (const p of points) if (spans.some(([lo, hi]) => p >= lo && p <= hi)) n++;
  return n;
}
