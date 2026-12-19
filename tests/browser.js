import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
mkdirSync("artifacts", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const base = "http://127.0.0.1:" + server.httpServer.address().port + "/";
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || "chrome",
    args: ["--enable-gpu"],
  });
  const p = await browser.newPage({ viewport: { width: 1300, height: 860 } }),
    errors = [];
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    if (r.request().url().startsWith(base) && r.request().method() === "GET")
      return r.continue();
    errors.push("Unexpected request");
    return r.abort();
  });
  await p.goto(base);
  await p.waitForSelector("canvas");
  const status = () => p.locator("#status").innerText();
  const screenshot = async () => p.screenshot({ path: "artifacts/demo.png" });
  async function visible() {
    const colors = await p.locator("canvas").evaluate((el) => {
      const c = document.createElement("canvas");
      c.width = 120;
      c.height = 96;
      const g = c.getContext("2d");
      g.drawImage(el, 0, 0, 120, 96);
      const data = new Uint32Array(g.getImageData(0, 0, 120, 96).data.buffer);
      return new Set(data).size;
    });
    assert.ok(
      colors > 40,
      "expected shaded geometry, got " + colors + " colors",
    );
  }

  assert.match(await status(), /Ready/);
  await visible();
  await p.click("#grab");
  await p.waitForFunction(() =>
    document.getElementById("status").textContent.includes("Grabbed"),
  );
  await screenshot();
  await p.waitForFunction(() =>
    document.getElementById("status").textContent.includes("Released"),
  );
  await p.click("#turn");
  await p.waitForFunction(() =>
    document.getElementById("status").textContent.includes("Turn complete"),
  );
  assert.match(await status(), /60°/);
  await visible();
  await p.click("#reset");
  assert.match(await status(), /Ready/);

  await p.setViewportSize({ width: 375, height: 810 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  assert.deepEqual(errors, []);
  console.log("Browser checks passed with no external requests.");
} finally {
  await browser?.close();
  await server.close();
}
