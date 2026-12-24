# CerebraIQ Technical Requirements

## 1. System design

```mermaid
flowchart LR
  Browser[React frontend] -->|local JPEG/PNG requests| API[FastAPI]
  API --> Model[CPU EfficientNet-B0]
  API --> History[Memory or opt-in SQLite summaries]
  API --> Batch[Bounded batch worker]
  API --> Search[NumPy similarity index]
  API --> Chat[CerebraChat]
  API --> Judge[Structured report judge]
  Chat --> Ollama[Loopback Ollama, optional]
  Judge --> Ollama
```

The browser handles navigation and ephemeral image previews. FastAPI owns inference, history, batch jobs, search, chat, and report evaluation. The model checkpoint is loaded once during application startup. The visual-search index is generated separately with `python -m backend.search`.

## 2. Technology and layout

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, and Playwright.
- **Backend:** Python, FastAPI, Pydantic, PyTorch, torchvision, Pillow, NumPy, scikit-learn, and httpx.
- **Model:** EfficientNet-B0 with four output labels: `glioma`, `meningioma`, `notumor`, and `pituitary`.
- **Image preprocessing:** JPEG/PNG decode, EXIF orientation, RGB conversion, resize/pad to 224 × 224, ImageNet normalization.
- **Repository layout:** `frontend/` contains the UI and browser workflows; `backend/` contains API, inference, and tests; `reports/` contains evaluation artifacts and technical reports; `docs/` contains product and technical requirements.

## 3. Runtime and local setup

Use Python 3.11 and Node.js 24, as documented in the root [README](../README.md). Run FastAPI on `127.0.0.1:8000`. During development, run Vite on its default local port and proxy API requests to FastAPI. For a built deployment, FastAPI serves `frontend/dist`.

The app requires the local checkpoint and evaluation artifacts for full inference. Similar-image search additionally requires the dataset, manifest, split, and generated `backend/reference.npz` index. These large/local artifacts are intentionally not versioned in Git.

## 4. API surface

All application APIs use `/api/v1` except the root `/health` endpoint.

| Area | Routes | Purpose |
|---|---|---|
| Readiness and metrics | `/health`, `/api/v1/model-info`, `/api/v1/metrics` | Service/model readiness and measured evaluation data |
| Analysis | `/api/v1/predict`, `/api/v1/explain` | Raw JPEG/PNG upload and prediction; optional explanation |
| History | `/api/v1/history`, `/api/v1/history/{id}` | List, retrieve, delete one, or clear all summaries |
| Batch | `/api/v1/batches/*` | Limits, create/poll/cancel jobs, submit bounded chunks, cleanup |
| Similarity | `/api/v1/search/*` | Index status, reference images, and similar-image queries |
| Chat | `/api/v1/chat/health`, `/api/v1/chat/stream` | Local-model readiness and newline-delimited JSON chat stream |
| Report judge | `/api/v1/llm-judge/health`, `/api/v1/evaluate-report` | Local-model readiness and structured report evaluation |

Interactive API schemas are exposed at `/docs` in a running local instance. See the [architecture report](../reports/v2_architecture.md) for the detailed route contracts.

## 5. Input bounds and processing

- Single-image request body: raw JPEG/PNG bytes, maximum 8 MiB.
- Image dimensions: shortest edge at least 32 pixels; longest edge at most 4096 pixels; single-frame input only.
- Batch defaults: at most 48 images and chunks of 4; server caps are 100 images and chunk size 8. At most two chunk tasks are queued concurrently.
- Search result count: bounded to 1–24.
- Chat question: 1–500 characters; up to four previous turns.
- Chat output uses the local model when ready; a safety filter checks generated output and uses a grounded topic-specific fallback when needed.

## 6. Persistence and privacy

- Uploaded image bytes are processed in memory and are not written as part of an analysis summary.
- Summary history is in memory by default. User-opted persistence uses local SQLite (`backend/local.sqlite` by default, configurable with `NEURO_DB`).
- Summary history is pruned after 24 hours on access and capped at 500 records per store.
- Browser previews and UI settings are client-side; refreshing the page releases the in-memory previews.
- API responses use no-store caching headers. The backend validates host headers and limits Ollama connections to loopback addresses.
- The application has no authentication or multi-user isolation. Keep it bound to loopback; do not use real patient-identifiable data.

## 7. Configuration

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Loopback Ollama endpoint; non-loopback hosts are rejected |
| `OLLAMA_MODEL` | `llama3.2:latest` | Locally installed Ollama model |
| `OLLAMA_TIMEOUT` | `90` seconds | Ollama request timeout |
| `NEURO_DB` | `backend/local.sqlite` | Optional SQLite path; test mode uses memory |
| `BATCH_LIMIT` | `48` | Batch count limit, clamped to 1–100 |
| `BATCH_CHUNK` | `4` | Batch chunk size, clamped to 1–8 |

Restart FastAPI after changing environment variables.

## 8. Model and data artifacts

The classifier returns softmax class scores; they are not calibrated patient probabilities. The model accepts unrelated images and always selects one of its four labels. Grad-CAM is exploratory attention, not segmentation. Metrics are dataset-level and do not establish clinical performance or patient-level generalization.

The source training images under `data/Training` are versioned in this repository from the pinned upstream commit documented in the README. Model weights, generated manifest, SQLite database, and similarity index are excluded from version control. Preserve dataset attribution and do not redistribute other data or derived artifacts without permission.

## 9. Validation

```powershell
python -m pytest backend/tests -q
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

The Playwright workflow additionally requires the built app, local dataset, and Microsoft Edge. Live chat checks require the local Ollama model. See the root README and [testing report](../reports/v2_testing_report.md).

## 10. Known technical limitations

- No DICOM support, PACS integration, authentication, or multi-user isolation.
- No clinical calibration, external validation, demographic analysis, or verified patient-level split.
- Similarity is feature-space cosine similarity, not diagnostic evidence.
- The local language model can generate incorrect content; the chat guardrails and judge are fallible and do not validate clinical accuracy.
- Deployment beyond a single-user local research environment requires a separate security, privacy, reliability, and clinical review.
