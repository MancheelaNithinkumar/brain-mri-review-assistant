# CerebraIQ V2 architecture

```mermaid
flowchart LR
  UI[React Router] -->|JPEG or PNG| API[Local FastAPI]
  API --> E[Shared EfficientNet-B0]
  E --> G[Report and Grad-CAM]
  E --> B[Batch worker]
  E --> S[NumPy cosine search]
  G --> H[Memory or SQLite summaries]
  B --> H
  S --> H
  H --> C[CerebraChat]
  H --> J[Judge]
  C --> O[Local Ollama gate]
  J --> O
  N[NCI notes] --> C
```

Use one local user and one process. FastAPI loads the checkpoint once per lifespan. The offline indexer has a separate process. React Router handles deep links, and Lucide supplies icons. Existing NumPy, httpx, Axios and Recharts remain. See [setup](../README.md).

## API

All paths except /health use /api/v1. See /docs for schemas.

| Method | Path | Contract |
|---|---|---|
| GET | /health, /model-info, /metrics | Readiness, model signature and measured metrics with split counts |
| POST | /predict, /explain | Raw JPEG/PNG up to 8 MiB. Explain saves a summary. Optional retain=true |
| GET | /history, /history/{id} | Summaries with creation time, model, optional judge and linked references |
| DELETE | /history/{id} | Single record or all for global cleanup |
| GET | /llm-judge/health, /chat/health | Local model availability |
| POST | /evaluate-report | Original structured report contract. With analysis_id verify against server record and attach result |
| GET | /batches/limits, /batches/{id} | Limits and pollable job state |
| POST | /batches, /batches/{id}/chunks, /batches/{id}/cancel | [Batch protocol](bulk_analysis.md) |
| DELETE | /batches/{id} | Release queue state |
| GET | /search/index-status, /search/reference/{id} | Index readiness and training preview |
| POST | /search/similar | Raw query, k=1–24, optional label and analysis_id. Linked query must match original digest |
| POST | /chat/stream | JSON with analysis_id and question. Newline-delimited JSON response |

## Privacy

FastAPI never writes upload images to disk. Summaries include a random ID, scores, time, model, a single-upload digest and optional judge and search data. Default memory clears at restart. Opt-in SQLite uses backend/local.sqlite or NEURO_DB. Each store limits records to 500 and prunes records older than 24 hours on access. Idle storage can persist beyond that time. Browser memory holds up to 12 individual reviews plus a batch. Clear the batch and history explicitly. Refresh releases previews. Settings use localStorage. No authentication, encrypted database or multi-user isolation. Do not publish images, weights, index or summaries.
