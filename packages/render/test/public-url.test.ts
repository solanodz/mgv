import { afterEach, describe, expect, it } from "vitest";
import { isPrivateIp, refusePublicUrl } from "../src/public-url.js";

describe("extraction only visits the public web", () => {
  afterEach(() => {
    delete process.env.CUTSIDE_ALLOW_LOCAL;
    delete process.env.MGV_ALLOW_LOCAL;
    delete process.env.GOOD_TASTE_ALLOW_LOCAL;
  });

  it("knows private, local and metadata addresses", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      // As a URL writes them.
      "::ffff:7f00:1",
      "::7f00:1",
      "::ffff:a9fe:a9fe",
      "64:ff9b::7f00:1",
      "64:ff9b::a9fe:a9fe",
      "2002:7f00:1::",
      "0:0:0:0:0:0:0:1",
      "::",
      "ff02::1",
    ])
      expect(isPrivateIp(ip), ip).toBe(true);
    for (const ip of [
      "93.184.216.34",
      "1.1.1.1",
      "2606:4700:4700::1111",
      "::ffff:101:101",
      "64:ff9b::101:101",
    ])
      expect(isPrivateIp(ip), ip).toBe(false);
  });

  it("refuses other schemes and local hosts", async () => {
    for (const url of [
      "file:///etc/passwd",
      "javascript:alert(1)",
      "http://localhost:3000",
      "http://127.0.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]:3000/",
      "http://printer.local/",
    ])
      expect(await refusePublicUrl(url), url).not.toBeNull();
  });

  it("tells how a person allows their own site", async () => {
    expect(await refusePublicUrl("http://localhost:3000")).toContain("CUTSIDE_ALLOW_LOCAL=1");
  });

  it("lets a person allow local addresses for their own site", async () => {
    process.env.CUTSIDE_ALLOW_LOCAL = "1";
    expect(await refusePublicUrl("http://localhost:3000")).toBeNull();
    expect(await refusePublicUrl("file:///etc/passwd")).not.toBeNull();
  });

  it.each(["MGV_ALLOW_LOCAL", "GOOD_TASTE_ALLOW_LOCAL"])(
    "still takes the setting as %s, its name from before",
    async (old) => {
      process.env[old] = "1";
      expect(await refusePublicUrl("http://localhost:3000")).toBeNull();
    },
  );
});
