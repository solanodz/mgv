import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MODELS, readyModels, type ModelFile } from "../src/models.js";

const body = "a model";
let server: Server;
let asked = 0;
let model: ModelFile;

beforeAll(async () => {
  server = createServer((req, res) => {
    asked++;
    res.writeHead(req.url === "/model" ? 200 : 404);
    res.end(req.url === "/model" ? body : "");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  model = {
    file: "one.onnx",
    url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/model`,
    bytes: body.length,
    sha256: createHash("sha256").update(body).digest("hex"),
  };
});
afterAll(() => server.close());

const folder = () => mkdtempSync(join(tmpdir(), "cutside-models-"));

describe("the models", () => {
  it("are downloaded once", async () => {
    const into = folder();
    const said: string[] = [];
    asked = 0;
    for (let i = 0; i < 2; i++) await readyModels(into, (l) => said.push(l), [model]);
    expect(readFileSync(join(into, "one.onnx"), "utf8")).toBe(body);
    expect([asked, said.length]).toEqual([1, 1]);
  });

  it("are refused when they aren't the published ones, and leave nothing behind", async () => {
    const into = folder();
    const other = { ...model, sha256: "0".repeat(64) };
    await expect(readyModels(into, undefined, [other])).rejects.toThrow("isn't the file");
    const gone = { ...model, url: `${model.url}-gone` };
    await expect(readyModels(into, undefined, [gone])).rejects.toThrow("answered 404");
    expect(readdirSync(into)).toEqual([]);
  });

  it("are each one published version", () => {
    for (const m of MODELS) expect(m.url).toMatch(/\/resolve\/[0-9a-f]{40}\//);
  });
});
