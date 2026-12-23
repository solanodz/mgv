import { art } from "./art";
import type { Maker } from "./things";

/** How much finer a thing is drawn before its pixels are taken from it. */
const FINER = 4;
/** Times a second that a thing is drawn. */
const RATE = 15;

/** A thing made of pixels, `pixels` of them along its longer side, on a canvas of its own. */
export function sprite(make: Maker, pixels: number) {
  const drawing = art[make];
  const fit = pixels / Math.max(drawing.w, drawing.h);
  const [w, h] = [Math.round(drawing.w * fit), Math.round(drawing.h * fit)];
  const fine = document.createElement("canvas");
  const el = document.createElement("canvas");
  [fine.width, fine.height, el.width, el.height] = [w * FINER, h * FINER, w, h];
  const big = fine.getContext("2d");
  const small = el.getContext("2d", { willReadFrequently: true });
  let was = "";
  return {
    ...{ el, w, h },
    paint(time: number, light: boolean) {
      const now = `${String(Math.floor(time * RATE))}${String(light)}`;
      if (!big || !small || now === was) return;
      was = now;
      big.setTransform(1, 0, 0, 1, 0, 0);
      big.clearRect(0, 0, fine.width, fine.height);
      big.setTransform(fine.width / drawing.w, 0, 0, fine.height / drawing.h, 0, 0);
      big.save();
      drawing.draw(big, time, light);
      big.restore();
      small.clearRect(0, 0, w, h);
      small.imageSmoothingQuality = "high";
      small.drawImage(fine, 0, 0, w, h);
      // A pixel is there or it is not.
      const dots = small.getImageData(0, 0, w, h);
      for (let p = 3; p < dots.data.length; p += 4)
        dots.data[p] = (dots.data[p] ?? 0) < 120 ? 0 : 255;
      small.putImageData(dots, 0, 0);
    },
    rest: drawing.rest,
  };
}
