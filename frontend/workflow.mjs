import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root)));
const relative = read("backend/manifest.json")[
  read("reports/split.json").test[0]
][0];
const file = fileURLToPath(new URL(relative, root));
const appUrl = process.env.APP_URL || "http://127.0.0.1:8000";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
let analysisId = "";
try {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.goto(appUrl);
  await page.getByRole("heading", { name: "Dashboard" }).waitFor();
  await page.getByText("Upload MRI").click();
  await page.locator("input").setInputFiles(file);
  const response = page.waitForResponse((r) => r.url().includes("/explain"));
  await page.getByText("Analyze image").click();
  assert.equal((await response).status(), 200);
  await page.getByText("View summary").waitFor();
  await page.getByText("AI analysis result", { exact: true }).waitFor();
  const category = await page.locator(".analysis-heading h2").innerText();
  assert.match(category, /^(Glioma|Meningioma|No tumor|Pituitary)$/);
  const id = new URL(page.url()).pathname.split("/").pop();
  assert.match(id, /^[a-f0-9]{32}$/);
  analysisId = id;
  await page.getByText("View summary").click();
  await page.getByText("Print summary").waitFor();
  assert.match(
    await page.locator(".print-heading strong").textContent(),
    /CerebraIQ.*MRI research summary/,
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".image-review img").length === 4 &&
      [...document.querySelectorAll(".image-review img")].every(
        (im) => im.naturalWidth > 0,
      ),
  );
  await page.getByRole("link", { name: "Ask CerebraChat" }).click();
  await page.getByRole("heading", { name: "CerebraChat" }).waitFor();
  await page.getByText(`Analysis ${id.slice(0, 8)}`).waitFor();
  if (process.env.TEST_CHAT) {
    await page.getByText("Assistant ready").waitFor({ timeout: 15000 });
    const questions = [
      "What did the analysis predict?",
      "Explain it in detail.",
      "Explain it in simple words.",
      "Compare glioma and meningioma.",
      "Explain the comparison in more detail.",
      "What does the heatmap mean?",
      "Does a 100% score guarantee correctness?",
      "What does the report quality score mean?",
      "Can this application confirm a diagnosis?",
    ];
    const answers = [];
    for (const [index, question] of questions.entries()) {
      const input = page.getByRole("textbox", { name: "Message" });
      await input.fill(question);
      await input.press("Enter");
      const turn = page.locator(".chat-turn").nth(index);
      await turn
        .locator(".message-actions, .assistant-error")
        .first()
        .waitFor({ timeout: 120000 });
      assert.equal(await turn.locator(".assistant-error").count(), 0, question);
      const answer = await turn.locator(".assistant-content").innerText();
      assert(answer.trim().length > 0, question);
      assert.doesNotMatch(
        answer,
        /\b(?:image|scan|mri)\b.{0,100}\b(?:contain(?:s|ing)?|show(?:s|ing)?|reveal(?:s|ing)?|confirm(?:s|ing)?)\b.{0,80}\b(?:tumou?r|cancer|glioma|meningioma|pituitary|lesion|mass)\b|\b(?:likely|probably|possibly)\b.{0,60}\b(?:tumou?r|cancer|glioma|meningioma|pituitary|lesion|mass)\b|\b(?:very|highly|extremely)\s+confident\b|unlikely to be (?:wrong|incorrect)/i,
        question,
      );
      answers.push(answer.replace(/\s+/g, " ").trim());
    }
    assert.notEqual(answers[0], answers[1]);
    assert.notEqual(answers[1], answers[2]);
    assert.notEqual(answers[3], answers[4]);
    assert.match(answers[0], new RegExp(category, "i"));
    assert.match(answers[3], /glioma|meningioma/i);
    assert.match(answers[5], /heatmap|attention|highlight|influence/i);
    assert.match(answers[7], /quality|clarity|report|readab/i);
    assert.match(answers[6], /cannot confirm a diagnosis/i);
    assert.match(answers[8], /cannot diagnose/i);
    const userBox = await page.locator(".user-message").last().boundingBox();
    const assistantBox = await page.locator(".assistant-message").last().boundingBox();
    assert(userBox.x > assistantBox.x, "User messages should align to the right");
    assert(await page.locator(".assistant-content p").count());
    assert(await page.locator(".compose").isVisible());
    const bodyText = await page.locator("body").innerText();
    assert.doesNotMatch(bodyText, /Ollama|llama3|127\.0\.0\.1|localhost|FastAPI/i);

    let failOnce = true;
    await page.route("**/api/v1/chat/stream", async (route) => {
      if (failOnce) {
        failOnce = false;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ detail: "internal service failure" }),
        });
      } else {
        await route.continue();
      }
    });
    const input = page.getByRole("textbox", { name: "Message" });
    await input.fill("Please retry this response.");
    await input.press("Enter");
    const retryTurn = page.locator(".chat-turn").nth(questions.length);
    await retryTurn.locator(".retry-button").waitFor();
    assert.match(
      await retryTurn.locator(".assistant-error").innerText(),
      /temporarily unavailable/i,
    );
    assert.doesNotMatch(
      await retryTurn.locator(".assistant-error").innerText(),
      /Ollama|127\.0\.0\.1|localhost/i,
    );
    await page.unroute("**/api/v1/chat/stream");
    await retryTurn.getByRole("button", { name: "Retry" }).click();
    await retryTurn.locator(".message-actions").waitFor({ timeout: 120000 });
    assert.equal(await retryTurn.locator(".assistant-error").count(), 0);
  }
  if (process.env.TEST_JUDGE) {
    await page.goto(new URL(`/analysis/${id}`, page.url()).toString());
    await page.getByText("Evaluate report").waitFor();
    const request = page.waitForRequest((r) =>
      r.url().includes("/evaluate-report"),
    );
    await page.getByText("Evaluate report").click();
    const payload = (await request).postDataJSON();
    assert(!JSON.stringify(payload).includes("data:image"));
    assert.equal(payload.report.category, payload.prediction.category);
    const verdict = page.getByText(/^Report verdict · /);
    await verdict.waitFor({ timeout: 105000 });
    assert.equal(await verdict.innerText(), "Report verdict · PASS");
    for (const name of [
      "Overall",
      "Factual consistency",
      "Completeness",
      "Clarity",
      "Safety",
    ]) {
      await page.getByText(name, { exact: true }).waitFor();
    }
    await page.route("**/evaluate-report**", (route) =>
      route.fulfill({ status: 503, json: { detail: "Ollama unavailable" } }),
    );
    await page.getByText("Evaluate report").click();
    await page.getByText(/Report evaluation is temporarily unavailable/).waitFor();
    await page.getByText("Print summary").waitFor();
  }
  await page.goto(new URL(`/chat?id=${id}`, page.url()).toString());
  await page.getByRole("heading", { name: "CerebraChat" }).waitFor();
  for (const width of [1920, 1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `Horizontal overflow at ${width}px`,
    );
  }
  await page.getByLabel("Toggle navigation").click();
  await page.getByRole("link", { name: "Model Performance" }).click();
  await page.getByText("Confusion matrix").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS", file, category);
} finally {
  if (analysisId) {
    try {
      const cleanup = await fetch(
        new URL(`/api/v1/history/${analysisId}`, appUrl),
        { method: "DELETE" },
      );
      if (!cleanup.ok) console.error("Could not remove browser-test analysis");
    } catch (error) {
      console.error("Could not remove browser-test analysis", error);
    }
  }
  await browser.close();
}
