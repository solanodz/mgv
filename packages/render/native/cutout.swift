// Tells who and what is in a video apart from what is behind them, with the models macOS has
// built in (Vision): nothing is downloaded and no frame leaves the machine.
//
//   cutout find <width> <height>             frames in; one line of JSON out: the subjects seen
//   cutout cut <width> <height> <subjects>   frames in; for each, the back and every subject out,
//                                            and on stderr, at the end, what each one did
//
// Frames are raw RGBA, on stdin and stdout, one after another. <subjects> is JSON, as `find`
// gives them; one with "at" is a thing looked for inside that box, which `find` didn't see.
// Boxes are [x, y, w, h] as parts of the frame, from its top left.
import Accelerate
import CoreImage
import Foundation
import Vision

struct Subject: Codable {
  var kind: String
  /// Where it was when it was first seen.
  var box: [Double]
  /// All the room it takes up as it moves.
  var reach: [Double]?
  /// Frames it was seen in, of those looked at.
  var seen: Int?
  /// The person or agent pointed at it: it is looked for in here.
  var at: [Double]?
}

func fail(_ message: String) -> Never {
  FileHandle.standardError.write((message + "\n").data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
guard args.count >= 4, let W = Int(args[2]), let H = Int(args[3]), W > 1, H > 1 else {
  fail("cutout find|cut <width> <height> [subjects]")
}
let N = W * H

typealias Mask = [UInt8]

// ── Frames ───────────────────────────────────────────────────────────────────

/// The next frame, as RGBA bytes; nil at the end.
func nextFrame(_ into: inout [UInt8]) -> Bool {
  var got = 0
  while got < N * 4 {
    let n = into.withUnsafeMutableBytes { fread($0.baseAddress! + got, 1, N * 4 - got, stdin) }
    if n == 0 { return false }
    got += n
  }
  return true
}

func put(_ frame: [UInt8]) {
  let n = frame.withUnsafeBytes { fwrite($0.baseAddress!, 1, N * 4, stdout) }
  if n != N * 4 { fail("The frames could not be written.") }
}

/// A frame, or a part of it, as Vision takes it.
func pixels(_ frame: [UInt8], x: Int = 0, y: Int = 0, w: Int = W, h: Int = H) -> CVPixelBuffer {
  var buffer: CVPixelBuffer?
  let how = [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary
  CVPixelBufferCreate(nil, w, h, kCVPixelFormatType_32BGRA, how, &buffer)
  guard let b = buffer else { fail("There is no memory for a frame.") }
  CVPixelBufferLockBaseAddress(b, [])
  frame.withUnsafeBytes { raw in
    var from = vImage_Buffer(
      data: UnsafeMutableRawPointer(mutating: raw.baseAddress! + (y * W + x) * 4),
      height: vImagePixelCount(h), width: vImagePixelCount(w), rowBytes: W * 4)
    var to = vImage_Buffer(
      data: CVPixelBufferGetBaseAddress(b), height: vImagePixelCount(h),
      width: vImagePixelCount(w), rowBytes: CVPixelBufferGetBytesPerRow(b))
    vImagePermuteChannels_ARGB8888(&from, &to, [2, 1, 0, 3], vImage_Flags(kvImageNoFlags))
  }
  CVPixelBufferUnlockBaseAddress(b, [])
  return b
}

/// A mask of any size, as bytes at `w` by `h`.
func bytes(_ b: CVPixelBuffer, _ w: Int, _ h: Int) -> Mask {
  CVPixelBufferLockBaseAddress(b, .readOnly)
  defer { CVPixelBufferUnlockBaseAddress(b, .readOnly) }
  let bw = CVPixelBufferGetWidth(b)
  let bh = CVPixelBufferGetHeight(b)
  var small = Mask(repeating: 0, count: bw * bh)
  let base = CVPixelBufferGetBaseAddress(b)!
  let row = CVPixelBufferGetBytesPerRow(b)
  let float = CVPixelBufferGetPixelFormatType(b) == kCVPixelFormatType_OneComponent32Float
  for y in 0..<bh {
    if float {
      let line = (base + y * row).assumingMemoryBound(to: Float.self)
      for x in 0..<bw { small[y * bw + x] = UInt8(max(0, min(1, line[x])) * 255) }
    } else {
      let line = (base + y * row).assumingMemoryBound(to: UInt8.self)
      for x in 0..<bw { small[y * bw + x] = line[x] }
    }
  }
  if bw == w && bh == h { return small }
  var out = Mask(repeating: 0, count: w * h)
  small.withUnsafeMutableBytes { s in
    out.withUnsafeMutableBytes { o in
      var from = vImage_Buffer(
        data: s.baseAddress, height: vImagePixelCount(bh), width: vImagePixelCount(bw), rowBytes: bw)
      var to = vImage_Buffer(
        data: o.baseAddress, height: vImagePixelCount(h), width: vImagePixelCount(w), rowBytes: w)
      vImageScale_Planar8(&from, &to, nil, vImage_Flags(kvImageHighQualityResampling))
    }
  }
  return out
}

// ── Masks ────────────────────────────────────────────────────────────────────

/// Every pixel takes the most (or the average) of those `r` around it.
func around(_ m: Mask, _ r: Int, average: Bool = false) -> Mask {
  var source = m
  var out = Mask(repeating: 0, count: N)
  let k = vImagePixelCount(r * 2 + 1)
  source.withUnsafeMutableBytes { s in
    out.withUnsafeMutableBytes { o in
      var a = vImage_Buffer(
        data: s.baseAddress, height: vImagePixelCount(H), width: vImagePixelCount(W), rowBytes: W)
      var b = vImage_Buffer(
        data: o.baseAddress, height: vImagePixelCount(H), width: vImagePixelCount(W), rowBytes: W)
      if average {
        vImageBoxConvolve_Planar8(&a, &b, nil, 0, 0, UInt32(k), UInt32(k), 0, vImage_Flags(kvImageEdgeExtend))
      } else {
        vImageMax_Planar8(&a, &b, nil, 0, 0, k, k, vImage_Flags(kvImageNoFlags))
      }
    }
  }
  return out
}

/// Stretches a mask so `low` is nothing and `high` is all.
func levels(_ low: Double, _ high: Double) -> [UInt8] {
  (0..<256).map { UInt8(max(0, min(1, (Double($0) / 255 - low) / (high - low))) * 255) }
}

/// Where a mask is, as parts of the frame, and how much of the frame it fills; nil if nowhere.
func boxOf(_ m: Mask) -> (box: [Double], area: Double)? {
  var (x0, y0, x1, y1, n) = (W, H, -1, -1, 0)
  m.withUnsafeBufferPointer { p in
    for y in 0..<H {
      for x in 0..<W where p[y * W + x] > 127 {
        n += 1
        if x < x0 { x0 = x }
        if x > x1 { x1 = x }
        if y < y0 { y0 = y }
        y1 = y
      }
    }
  }
  if n == 0 { return nil }
  let (w, h) = (Double(W), Double(H))
  return (
    [Double(x0) / w, Double(y0) / h, Double(x1 - x0 + 1) / w, Double(y1 - y0 + 1) / h],
    Double(n) / Double(N)
  )
}

/// How much two boxes are the same one: what they share over what they take up together.
func alike(_ a: [Double], _ b: [Double]) -> Double {
  let w = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])
  let h = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1])
  if w <= 0 || h <= 0 { return 0 }
  return w * h / (a[2] * a[3] + b[2] * b[3] - w * h)
}

/// The box that holds both.
func both(_ a: [Double], _ b: [Double]) -> [Double] {
  let (x, y) = (min(a[0], b[0]), min(a[1], b[1]))
  return [x, y, max(a[0] + a[2], b[0] + b[2]) - x, max(a[1] + a[3], b[1] + b[3]) - y]
}

/// How much of `a` is inside `b`.
func shared(_ a: Mask, _ b: Mask) -> Double {
  var (n, both) = (0, 0)
  for i in stride(from: 0, to: a.count, by: 3) where a[i] > 127 {
    n += 1
    if b[i] > 127 { both += 1 }
  }
  return n == 0 ? 0 : Double(both) / Double(n)
}

// ── Who and what is on a frame ───────────────────────────────────────────────

struct Found {
  let kind: String
  let mask: Mask
  let box: [Double]
}

/// Smaller than this part of the frame it is a speck, not a subject.
let SPECK = 0.004

// Kept from frame to frame: the model steadies its edges with the ones before.
let people = VNGeneratePersonSegmentationRequest()
people.qualityLevel = .accurate
people.outputPixelFormat = kCVPixelFormatType_OneComponent8
let inOrder = VNSequenceRequestHandler()

func instances(_ o: VNInstanceMaskObservation, _ h: VNImageRequestHandler) -> [CVPixelBuffer] {
  o.allInstances.compactMap { try? o.generateScaledMaskForImage(forInstances: [$0], from: h) }
}

/// Everyone's edges on one mask, hair and all.
func everyone(_ frame: CVPixelBuffer) -> Mask {
  try? inOrder.perform([people], on: frame)
  guard let seen = people.results?.first else { return Mask(repeating: 0, count: N) }
  return bytes(seen.pixelBuffer, W, H)
}

/// Each person and each thing that stands out, with its own mask.
func look(_ frame: CVPixelBuffer, things: Bool) -> (found: [Found], people: Mask) {
  let all = everyone(frame)
  let handler = VNImageRequestHandler(cvPixelBuffer: frame)
  let each = VNGeneratePersonInstanceMaskRequest()
  let standing = VNGenerateForegroundInstanceMaskRequest()
  try? handler.perform([each, standing])
  let stands = standing.results?.first.flatMap {
    try? $0.generateScaledMaskForImage(forInstances: $0.allInstances, from: handler)
  }
  let whole = stands.map { bytes($0, W, H) } ?? Mask(repeating: 0, count: N)

  var found: [Found] = []
  let bodies = (each.results?.first).map { instances($0, handler).map { bytes($0, W, H) } } ?? []
  // Whose each pixel is: the edges come from everyone's mask, which is finer, and go to the
  // person nearest to them.
  let near = bodies.count > 1 ? bodies.map { around($0, max(2, W / 90), average: true) } : []
  let solid = levels(0.4, 0.7)
  let edge = levels(0.08, 0.92)
  for (i, body) in bodies.enumerated() {
    var mask = Mask(repeating: 0, count: N)
    for p in 0..<N {
      if !near.isEmpty {
        let mine = near[i][p]
        if mine < 6 || near.indices.contains(where: { $0 != i && near[$0][p] > mine }) { continue }
      }
      // The finer mask leaves holes inside a body now and then. They are filled only where the
      // other two agree: one of them alone also fills the gap between an arm and a side.
      mask[p] = max(edge[Int(all[p])], min(solid[Int(body[p])], solid[Int(whole[p])]))
    }
    if let b = boxOf(mask), b.area > SPECK { found.append(Found(kind: "person", mask: mask, box: b.box)) }
  }
  if things, let seen = standing.results?.first {
    let firm = levels(0.3, 0.8)
    for m in instances(seen, handler) {
      let mask = bytes(m, W, H).map { firm[Int($0)] }
      guard let b = boxOf(mask), b.area > SPECK, shared(mask, all) < 0.3 else { continue }
      found.append(Found(kind: "thing", mask: mask, box: b.box))
    }
  }
  return (found, all)
}

/// A box with its middle in place, `k` times as large, inside the frame.
func grown(_ b: [Double], _ k: Double) -> [Double] {
  let (x0, y0) = (max(0, b[0] - b[2] * (k - 1) / 2), max(0, b[1] - b[3] * (k - 1) / 2))
  let (x1, y1) = (min(1, b[0] + b[2] * (k + 1) / 2), min(1, b[1] + b[3] * (k + 1) / 2))
  return [x0, y0, x1 - x0, y1 - y0]
}

/// The mask without what isn't the thing: crumbs apart from it, and pinholes in it.
func whole(_ mask: Mask) -> Mask {
  let cell = 4
  let (w, h) = ((W + cell - 1) / cell, (H + cell - 1) / cell)
  var on = [Bool](repeating: false, count: w * h)
  for y in 0..<h {
    for x in 0..<w {
      on[y * w + x] = mask[min(H - 1, y * cell + cell / 2) * W + min(W - 1, x * cell + cell / 2)] > 127
    }
  }
  // Every patch of cells alike, with its size and whether it reaches the frame's edge.
  var patch = [Int](repeating: -1, count: w * h)
  var patches: [(on: Bool, size: Int, edge: Bool)] = []
  var stack: [Int] = []
  for start in 0..<(w * h) where patch[start] < 0 {
    let id = patches.count
    var (size, edge) = (0, false)
    patch[start] = id
    stack.append(start)
    while let c = stack.popLast() {
      size += 1
      let (x, y) = (c % w, c / w)
      if x == 0 || y == 0 || x == w - 1 || y == h - 1 { edge = true }
      for (i, j) in [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)]
      where i >= 0 && j >= 0 && i < w && j < h {
        let n = j * w + i
        if patch[n] < 0 && on[n] == on[start] {
          patch[n] = id
          stack.append(n)
        }
      }
    }
    patches.append((on[start], size, edge))
  }
  let most = patches.filter(\.on).map(\.size).max() ?? 0
  if most == 0 { return mask }
  var out = mask
  for y in 0..<H {
    for x in 0..<W {
      let it = patches[patch[(y / cell) * w + x / cell]]
      if it.on && it.size * 12 < most { out[y * W + x] = 0 }
      // A cup's handle is larger than this: only what the model missed is.
      if !it.on && !it.edge && it.size * 40 < most { out[y * W + x] = 255 }
    }
  }
  return out
}

/// What stands out inside a box, looked at up close: how something that doesn't stand out on the
/// whole frame is told from what is around it. Nobody's body is part of it.
func closeUp(_ frame: [UInt8], _ at: [Double], people: Mask) -> Mask? {
  let x = max(0, Int(at[0] * Double(W)))
  let y = max(0, Int(at[1] * Double(H)))
  let w = min(W - x, Int(at[2] * Double(W)))
  let h = min(H - y, Int(at[3] * Double(H)))
  if w < 32 || h < 32 { return nil }
  let handler = VNImageRequestHandler(cvPixelBuffer: pixels(frame, x: x, y: y, w: w, h: h))
  let standing = VNGenerateForegroundInstanceMaskRequest()
  try? handler.perform([standing])
  guard let seen = standing.results?.first else { return nil }
  var mask = Mask(repeating: 0, count: N)
  let firm = levels(0.3, 0.8)
  var any = false
  for m in instances(seen, handler) {
    let part = bytes(m, w, h).map { firm[Int($0)] }
    var (n, body) = (0, 0)
    for j in 0..<h {
      for i in 0..<w where part[j * w + i] > 127 {
        n += 1
        if people[(y + j) * W + x + i] > 127 { body += 1 }
      }
    }
    // Someone reaching into the box isn't the thing in it.
    if n == 0 || Double(body) / Double(n) > 0.5 { continue }
    any = true
    for j in 0..<h {
      for i in 0..<w {
        let p = (y + j) * W + x + i
        mask[p] = max(mask[p], min(part[j * w + i], 255 - people[p]))
      }
    }
  }
  return any ? mask : nil
}

/// Pixel by pixel, what most of the looks say.
func voted(_ looks: [Mask]) -> Mask? {
  guard let first = looks.first else { return nil }
  if looks.count == 1 { return first }
  var out = first
  if looks.count == 2 {
    for p in 0..<N { out[p] = UInt8((Int(first[p]) + Int(looks[1][p])) / 2) }
    return out
  }
  let (a, b, c) = (looks[0], looks[1], looks[2])
  for p in 0..<N { out[p] = max(min(a[p], b[p]), min(max(a[p], b[p]), c[p])) }
  return out
}

/// How bright each pixel is, softened so a video's own noise doesn't count as movement.
func brightness(_ frame: [UInt8]) -> Mask {
  var out = Mask(repeating: 0, count: N)
  for p in 0..<N {
    out[p] = UInt8((Int(frame[p * 4]) * 77 + Int(frame[p * 4 + 1]) * 150 + Int(frame[p * 4 + 2]) * 29) >> 8)
  }
  return around(out, 3, average: true)
}

/// A thing followed through the video. The model tells things apart one frame at a time, and
/// changes its mind about a reflection or a shadow from one to the next: here it is asked three
/// ways, and where the picture stood still what was already known of it weighs more.
struct Followed {
  /// Where it is looked for, and its middle against the thing's own.
  var region: [Double]
  var off: (x: Double, y: Double)?
  var known: Mask?
  var light: Mask?

  init(_ region: [Double]) { self.region = region }
}

/// Where a thing is on the next frame, or nil when it isn't there.
func follow(
  _ it: inout Followed, _ frame: [UInt8], light now: Mask, people: Mask, seen: Mask? = nil
) -> Found? {
  var looks = [seen].compactMap { $0 }
  for k in [1, 1.08, 1.16].prefix(3 - looks.count) {
    if let m = closeUp(frame, grown(it.region, k), people: people) { looks.append(m) }
  }
  let new = voted(looks).map(whole)
  guard new != nil || it.known != nil else { return nil }
  if var was = it.known, let light = it.light {
    for p in 0..<N {
      let fresh = Int(new?[p] ?? 0)
      // Up to 3 of 255 it is still; from 12 it moved, and only this frame knows.
      let moved = min(9, max(0, abs(Int(now[p]) - Int(light[p])) - 3))
      let weight = 26 + moved * 230 / 9
      let mixed = Int(was[p]) * (256 - weight) + fresh * weight
      // Rounded towards what is new, or it would never arrive.
      was[p] = UInt8(min(255, (mixed + (fresh > Int(was[p]) ? 255 : 0)) >> 8))
      // Someone in front of it is in front of it now.
      was[p] = min(was[p], 255 - people[p])
    }
    it.known = was
  } else {
    it.known = new
  }
  it.light = now
  let sure = levels(0.3, 0.7)
  let mask = around(it.known!.map { sure[Int($0)] }, 1, average: true)
  guard let b = boxOf(mask), b.area > SPECK / 4 else {
    it.known = nil
    return nil
  }
  // Where it is looked for goes along with it, unhurried: a jump there is another answer here.
  let middle = (x: b.box[0] + b.box[2] / 2, y: b.box[1] + b.box[3] / 2)
  let here = (x: it.region[0] + it.region[2] / 2, y: it.region[1] + it.region[3] / 2)
  if let off = it.off {
    let (dx, dy) = (middle.x + off.x - here.x, middle.y + off.y - here.y)
    if hypot(dx, dy) > 0.01 {
      it.region[0] = min(max(0, it.region[0] + dx / 2), 1 - it.region[2])
      it.region[1] = min(max(0, it.region[1] + dy / 2), 1 - it.region[3])
    }
  } else {
    it.off = (here.x - middle.x, here.y - middle.y)
  }
  return Found(kind: "thing", mask: mask, box: b.box)
}

// ── Filling ──────────────────────────────────────────────────────────────────

/// The frame with everything that isn't `known` taken from what is around it: the known colors
/// are averaged into smaller and smaller pictures, and each hole filled from the first that
/// reaches it. Soft inside, right at the edges, which is where it shows.
func filled(_ frame: [UInt8], known: Mask) -> [UInt8] {
  typealias Level = (w: Int, h: Int, c: [SIMD4<Float>])
  let (hw, hh) = ((W + 1) / 2, (H + 1) / 2)
  var first = [SIMD4<Float>](repeating: .zero, count: hw * hh)
  for y in 0..<H {
    for x in 0..<W where known[y * W + x] > 127 {
      let p = (y * W + x) * 4
      first[(y / 2) * hw + x / 2] += SIMD4(
        Float(frame[p]), Float(frame[p + 1]), Float(frame[p + 2]), 1)
    }
  }
  for i in first.indices where first[i].w > 0 { first[i] /= first[i].w }
  var levels: [Level] = [(hw, hh, first)]
  while let last = levels.last, last.w > 1 || last.h > 1 {
    let (w, h) = ((last.w + 1) / 2, (last.h + 1) / 2)
    var c = [SIMD4<Float>](repeating: .zero, count: w * h)
    for y in 0..<last.h {
      for x in 0..<last.w { c[(y / 2) * w + x / 2] += last.c[y * last.w + x] }
    }
    // A corner that knows one pixel of four says less than a full one, until it is asked alone.
    for i in c.indices where c[i].w > 0 { c[i] /= max(1, c[i].w) }
    levels.append((w, h, c))
  }
  for l in stride(from: levels.count - 1, through: 0, by: -1) {
    let (w, h) = (levels[l].w, levels[l].h)
    if l == levels.count - 1 {
      for i in levels[l].c.indices where levels[l].c[i].w > 0 { levels[l].c[i] /= levels[l].c[i].w }
      continue
    }
    let up = levels[l + 1]
    for y in 0..<h {
      let v = max(0, min(Float(up.h - 1), (Float(y) + 0.5) / 2 - 0.5))
      let (y0, fy) = (Int(v), v - Float(Int(v)))
      let y1 = min(up.h - 1, y0 + 1)
      for x in 0..<w {
        let c = levels[l].c[y * w + x]
        if c.w >= 1 { continue }
        let u = max(0, min(Float(up.w - 1), (Float(x) + 0.5) / 2 - 0.5))
        let (x0, fx) = (Int(u), u - Float(Int(u)))
        let x1 = min(up.w - 1, x0 + 1)
        let top = up.c[y0 * up.w + x0] * (1 - fx) + up.c[y0 * up.w + x1] * fx
        let low = up.c[y1 * up.w + x0] * (1 - fx) + up.c[y1 * up.w + x1] * fx
        levels[l].c[y * w + x] = c + (top * (1 - fy) + low * fy) * (1 - c.w)
      }
    }
  }
  var out = frame
  let c = levels[0].c
  for y in 0..<H {
    let v = max(0, min(Float(hh - 1), (Float(y) + 0.5) / 2 - 0.5))
    let (y0, fy) = (Int(v), v - Float(Int(v)))
    let y1 = min(hh - 1, y0 + 1)
    for x in 0..<W where known[y * W + x] <= 127 {
      let u = max(0, min(Float(hw - 1), (Float(x) + 0.5) / 2 - 0.5))
      let (x0, fx) = (Int(u), u - Float(Int(u)))
      let x1 = min(hw - 1, x0 + 1)
      let top = c[y0 * hw + x0] * (1 - fx) + c[y0 * hw + x1] * fx
      let low = c[y1 * hw + x0] * (1 - fx) + c[y1 * hw + x1] * fx
      let s = top * (1 - fy) + low * fy
      let p = (y * W + x) * 4
      out[p] = UInt8(max(0, min(255, s.x)))
      out[p + 1] = UInt8(max(0, min(255, s.y)))
      out[p + 2] = UInt8(max(0, min(255, s.z)))
    }
  }
  return out
}

/// A subject alone. Its soft edges carry some of the wall it was in front of: they take the
/// subject's own color instead, so nothing glows around it over another ground.
func alone(_ frame: [UInt8], _ mask: Mask) -> [UInt8] {
  var sure = Mask(repeating: 0, count: N)
  for p in 0..<N where mask[p] > 242 { sure[p] = 255 }
  var out = filled(frame, known: sure)
  for p in 0..<N {
    let a = mask[p]
    if a > 150 && a <= 242 {
      let t = (Int(a) - 150) * 256 / 92
      for k in 0..<3 {
        let q = p * 4 + k
        out[q] = UInt8((Int(out[q]) * (256 - t) + Int(frame[q]) * t) >> 8)
      }
    }
    out[p * 4 + 3] = a
  }
  return out
}

// ── The commands ─────────────────────────────────────────────────────────────

/// Under this two boxes a frame apart aren't the same subject.
let SAME = 0.2

/// Each subject's own among what a frame shows: the closest pairs first, each used once.
func matched(_ last: [[Double]?], _ kinds: [String], _ found: [Found]) -> [Int?] {
  var pairs: [(s: Int, f: Int, score: Double)] = []
  for (s, box) in last.enumerated() {
    guard let box else { continue }
    for (f, it) in found.enumerated() where it.kind == kinds[s] {
      let score = alike(box, it.box)
      if score > SAME { pairs.append((s, f, score)) }
    }
  }
  var out = [Int?](repeating: nil, count: last.count)
  var used = Set<Int>()
  for p in pairs.sorted(by: { $0.score > $1.score }) where out[p.s] == nil && !used.contains(p.f) {
    out[p.s] = p.f
    used.insert(p.f)
  }
  return out
}

var frame = [UInt8](repeating: 0, count: N * 4)
switch args[1] {
case "find":
  var subjects: [Subject] = []
  var last: [[Double]?] = []
  while nextFrame(&frame) {
    autoreleasepool {
      let found = look(pixels(frame), things: true).found
      let mine = matched(last, subjects.map(\.kind), found)
      for (s, f) in mine.enumerated() {
        if let f {
          last[s] = found[f].box
          subjects[s].reach = both(subjects[s].reach!, found[f].box)
          subjects[s].seen! += 1
        }
      }
      for (f, it) in found.enumerated() where !mine.contains(f) {
        subjects.append(Subject(kind: it.kind, box: it.box, reach: it.box, seen: 1))
        last.append(it.box)
      }
    }
  }
  print(String(data: try! JSONEncoder().encode(subjects), encoding: .utf8)!)

case "cut":
  guard args.count > 4,
    let subjects = try? JSONDecoder().decode([Subject].self, from: args[4].data(using: .utf8)!),
    !subjects.isEmpty
  else { fail("cut needs the subjects.") }
  let nothing = [UInt8](repeating: 0, count: N * 4)
  let things = subjects.contains { $0.kind == "thing" && $0.at == nil }
  var last: [[Double]?] = subjects.map(\.box)
  var followed = subjects.map { s in s.at.map(Followed.init) }
  // What each one did over the whole video, said at the end on stderr.
  var story = subjects
  for s in story.indices { (story[s].seen, story[s].reach) = (0, nil) }
  // The first frames are read ahead and looked at backwards, so a thing is known from the start.
  var ahead: [[UInt8]] = []
  if subjects.contains(where: { $0.at != nil }) {
    while ahead.count < 12, nextFrame(&frame) { ahead.append(frame) }
    for one in ahead.reversed() {
      autoreleasepool {
        let bodies = everyone(pixels(one))
        let light = brightness(one)
        for s in subjects.indices where subjects[s].at != nil {
          _ = follow(&followed[s]!, one, light: light, people: bodies)
        }
      }
    }
    for s in subjects.indices { if let at = subjects[s].at { followed[s]!.region = at } }
    ahead.reverse()
  }
  func another() -> Bool {
    guard let one = ahead.popLast() else { return nextFrame(&frame) }
    frame = one
    return true
  }
  while another() {
    autoreleasepool {
      let (found, bodies) = look(pixels(frame), things: things)
      let light = subjects.contains { $0.kind == "thing" } ? brightness(frame) : []
      let mine = matched(
        last.enumerated().map { subjects[$0.offset].at == nil ? $0.element : nil },
        subjects.map(\.kind), found)
      var taken = Mask(repeating: 0, count: N)
      var layers: [Mask?] = []
      for s in subjects.indices {
        var it = mine[s].map { found[$0] }
        if subjects[s].kind == "thing" {
          // One that stood out by itself is followed from where it was first seen.
          if followed[s] == nil, let box = it?.box { followed[s] = Followed(grown(box, 1.15)) }
          if followed[s] != nil {
            it = follow(&followed[s]!, frame, light: light, people: bodies, seen: it?.mask)
          }
          if it == nil && subjects[s].at == nil { followed[s] = nil }
        }
        guard let it else {
          layers.append(nil)
          continue
        }
        last[s] = it.box
        story[s].seen! += 1
        story[s].reach = story[s].reach.map { both($0, it.box) } ?? it.box
        layers.append(it.mask)
        for p in 0..<N where it.mask[p] > taken[p] { taken[p] = it.mask[p] }
      }
      // A margin around them goes too: their shadow and the blur of their edge.
      let hole = around(taken, max(3, W / 120))
      var out = [[UInt8]](repeating: [], count: layers.count + 1)
      let whole = frame
      out.withUnsafeMutableBufferPointer { to in
        // Each writes its own place, and nothing else.
        nonisolated(unsafe) let to = to
        DispatchQueue.concurrentPerform(iterations: layers.count + 1) { i in
          to[i] =
            i == 0
            ? filled(whole, known: hole.map { $0 > 10 ? 0 : 255 })
            : layers[i - 1].map { alone(whole, $0) } ?? nothing
        }
      }
      for layer in out { put(layer) }
    }
  }
  FileHandle.standardError.write(try! JSONEncoder().encode(story))

default:
  fail("cutout find|cut <width> <height> [subjects]")
}
fflush(stdout)
