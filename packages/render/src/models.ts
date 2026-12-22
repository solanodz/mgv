// The two models the portable cutter runs, fetched the first time a video is taken apart on a
// machine without Apple's own. Each is one published version, checked byte by byte: another file
// under the same name is refused.
import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export type ModelFile = { file: string; url: string; bytes: number; sha256: string };

const hub = (repo: string, version: string, file: string) =>
  `https://huggingface.co/${repo}/resolve/${version}/onnx/${file}`;
const modnet = (file: string) =>
  hub("Xenova/modnet", "fa2fa546052fba4c08921230a26cc69a333fca12", file);
const edgetam = (file: string) =>
  hub("onnx-community/EdgeTAM-ONNX", "9c77c7bff7fd0f3079585fa17af7f730ddc531ed", file);

/** MODNet draws people's edges; EdgeTAM tells whose each pixel is. Both are Apache 2.0. */
export const MODELS: ModelFile[] = [
  {
    file: "modnet.onnx",
    url: modnet("model.onnx"),
    bytes: 25_888_640,
    sha256: "07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9",
  },
  {
    file: "vision_encoder.onnx",
    url: edgetam("vision_encoder.onnx"),
    bytes: 192_225,
    sha256: "ed068218eba96760fe02d04ce899c449660ac813a088d80ed7f42c8bb01e7cec",
  },
  {
    file: "vision_encoder.onnx_data",
    url: edgetam("vision_encoder.onnx_data"),
    bytes: 19_532_576,
    sha256: "21e75dba7077dfcb53e8c9a6e99977156f2240ff3f1f9cddc43d66aa1ecb528e",
  },
  {
    file: "prompt_encoder_mask_decoder.onnx",
    url: edgetam("prompt_encoder_mask_decoder.onnx"),
    bytes: 213_114,
    sha256: "d3668299ec3edf70fbb139ec642b54bf3d4be453fd1b688a6b5938e0856fe546",
  },
  {
    file: "prompt_encoder_mask_decoder.onnx_data",
    url: edgetam("prompt_encoder_mask_decoder.onnx_data"),
    bytes: 20_958_208,
    sha256: "dfa2125e30d08d388732f20c18fb63ab0f0f590cd270eb307f0c2b65919d1be8",
  },
];

async function hashOf(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

async function fetchOne(model: ModelFile, into: string): Promise<void> {
  const making = join(into, `${model.file}.${String(process.pid)}`);
  try {
    const answer = await fetch(model.url);
    if (!answer.ok || !answer.body) throw new Error(`the server answered ${String(answer.status)}`);
    await pipeline(Readable.fromWeb(answer.body as never), createWriteStream(making));
    if ((await hashOf(making)) !== model.sha256)
      throw new Error("what came isn't the file that was published");
    renameSync(making, join(into, model.file));
  } catch (e) {
    const cause = e instanceof Error && e.cause instanceof Error ? ` (${e.cause.message})` : "";
    throw new Error(
      `The models that tell people and things apart couldn't be downloaded: ${basename(model.file)}, from ${new URL(model.url).host}: ${e instanceof Error ? e.message : String(e)}${cause}. It is done once: try again with a connection.`,
      { cause: e },
    );
  } finally {
    rmSync(making, { force: true });
  }
}

/** The folder with every model, downloading those that aren't there yet. */
export async function readyModels(
  into: string,
  log: (line: string) => void = () => undefined,
  models = MODELS,
): Promise<string> {
  const missing = models.filter((m) => !existsSync(join(into, m.file)));
  if (!missing.length) return into;
  const size = missing.reduce((n, m) => n + m.bytes, 0);
  log(
    `Downloading the models that tell people and things apart, once (${String(Math.round(size / 1e6))} MB)`,
  );
  mkdirSync(into, { recursive: true });
  await Promise.all(missing.map((m) => fetchOne(m, into)));
  return into;
}
