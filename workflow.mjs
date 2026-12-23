import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (p) => JSON.parse(readFileSync(p));
const file = read("manifest.json")[read("reports/split.json").test[0]][0];
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.goto("http://127.0.0.1:8000");
  await page.getByText("Ready", { exact: true }).waitFor();
  await page.getByText("＋ Upload MRI").click();
  await page.locator("input").setInputFiles(file);
  const response = page.waitForResponse(r=>r.url().endsWith("/explain"));
  await page.getByText("Analyze image").click();
  assert.equal((await response).status(),200);
  await page.getByText("View summary").waitFor();
  const category = await page.getByRole("heading",{name:/Model category/}).innerText();
  assert.match(category,/Model category · (glioma|meningioma|notumor|pituitary)$/);
  const id = await page.getByText(/^Image [a-f0-9]{32}$/).innerText();
  await page.getByText("View summary").click();
  await page.getByText("Print summary").waitFor();
  await page.getByText(id).waitFor();
  await page.waitForFunction(
    () =>
      document.images.length === 3 &&
      [...document.images].every((im) => im.naturalWidth === 224),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.getByRole("button", { name: "Model evaluation" }).click();
  await page.getByText("Confusion matrix").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS", file, category);
} finally {
  await browser.close();
}
