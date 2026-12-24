# Verification

## Optional judge verification, 23 December 2026

The complete backend suite passed 20 tests with two warnings. The 18 judge cases used HTTP stubs, including a deliberately permissive PASS, to verify a complete report, incorrect category, missing and inconsistent scores, invented symptoms and measurements, missing warning, segmentation claim, diagnosis and exclusion claims, Grad-CAM status mismatch, malformed prediction or report, wrong checkpoint, connection failure (503), timeout (504), malformed JSON and schema violations (502), and unsupported claims. The two existing integration tests ran with the real checkpoint.

Strict TypeScript and Vite production build passed. Vite warned about a 675 kB JavaScript chunk. With Uvicorn and Ollama running, the following command passed in headless Edge.

```powershell
rtk node -e "process.env.TEST_JUDGE='1';import('./frontend/workflow.mjs')"
```

The test uploaded Tr-gl_0011.jpg, displayed the summary and three images, called the real judge without image data and verified the verdict and five score labels. A second evaluation simulated a 503 and checked the error message and print control. The mobile width and evaluation dashboard checks passed. See [live cases](llm_judge_evaluation.md) for separate API results. Timeouts and malformed replies were simulated.

## Original workflow

- rtk python -m pytest backend/tests -q -p no:cacheprovider passed both tests. Real checkpoint startup, metadata, metrics, disjoint groups, preprocessing, predictions for one image per category, probability consistency, summary fields and distinct visualization outputs passed. Invalid type, corrupt bytes and oversized body produced 415, 422 and 413.
- Strict TypeScript passed. Production Vite build passed with a 673 kB JavaScript chunk warning.
- rtk node workflow.mjs passed against local Uvicorn in headless Edge. The browser uploaded data/Training/glioma/Tr-gl_0011.jpg from the held-out partition and displayed glioma. It verified HTTP 200, summary identifier continuity, three decoded images, summary width at 390 pixels, the confusion matrix and no page errors.
- Pytest plugins emitted deprecation warnings. The blocked torchvision native image extension is unused. Docker, concurrent uploads, print output, other browsers and clinical accuracy on independent patients remain untested. Map rendering does not validate localization.
