import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url),
  path = (p) => fileURLToPath(new URL(p, root));
const file = path("data/Training/glioma/Tr-gl_0011.jpg");
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1380, height: 850 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e);
  });
  page.setDefaultTimeout(10000);
  const go = async (p) => {
    await page.goto((process.env.APP_URL || "http://127.0.0.1:8000") + "/" + p);
    await page.getByRole("heading", { level: 1 }).waitFor();
  };
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await go("batch");
  await page
    .locator("input[type=file]")
    .setInputFiles([file, path('frontend/index.html')]);
  await click("Start analysis");
  await page.getByText(/1 completed · 1 failed/).waitFor();
  for (const name of ["CSV", "JSON"]) {
    const event = page.waitForEvent("download");
    await click(name);
    const output = readFileSync(await (await event).path(), "utf8");
    if (name === "CSV") assert.equal(output.split("\n").length, 3);
    else assert.equal(JSON.parse(output).rows[1].state, "failed");
  }
  await page.getByText("Review + Grad-CAM").click();
  await page.getByText("Find similar MRI").click();
  await click("Search images");
  await page
    .getByText(/cosine similarity/)
    .last()
    .waitFor();
  await page.locator("button[aria-pressed]").first().waitFor();
  await page.getByText("Ask NeuroChat").click();
  await click("Compare glioma and meningioma");
  await page.getByText(/NCI Dictionary.*glioma/).waitFor({ timeout: 100000 });
  console.log("Batch, export, search and linked chat passed");
  await go("dashboard");
  await page.reload();
  await page.getByText("Dataset size").waitFor();
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement.textContent),
    "Skip to content",
  );
  await click("Toggle navigation");
  await page.reload();
  assert(await page.locator(".mini").count());
  await click("Toggle navigation");
  for (const route of [
    "dashboard",
    "batch",
    "search",
    "chat",
    "llm-judge",
    "settings",
    "evaluation",
    "history",
    "about",
    "analysis",
  ]) {
    await page.setViewportSize({ width: 375, height: 812 });
    await go(route);
    await page.waitForTimeout(200);
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= 375),
      route,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Routing, keyboard, collapse, mobile passed");
} finally {
  await browser.close();
}
