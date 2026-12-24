# CerebraIQ

**Intelligence Behind Every Image.**

CerebraIQ is a local research prototype for reviewing brain MRI images. It classifies supported images, provides model scores and optional visual explanations, and offers research tools for batch analysis, similar-image search, report review, and context-aware chat.

> **Research use only. Not a medical device.** A classifier result cannot diagnose or rule out disease. A qualified radiologist must make the clinical assessment. Use only images you are authorized to process, and do not expose this unauthenticated prototype to a public network.

## What it does

- Analyze one JPEG or PNG image and show one of four model labels with relative class scores.
- Generate an optional Grad-CAM visualization to show image regions that influenced a model score. It is not a segmentation mask or tumor boundary.
- Review measured evaluation metrics and documented limitations.
- Process bounded batches and export results.
- Search a locally built, training-partition image index for visual similarities. Similarity does not establish shared pathology.
- Ask CerebraChat questions about a selected analysis and curated educational notes. The chat is not an image interpreter or diagnostic service.
- Optionally evaluate structured report text with a local Ollama model.
- Keep analysis history in memory by default, or opt in to local SQLite retention in Settings.

**Supported image input:** single-frame JPEG or PNG, up to 8 MiB, with supported dimensions from 32 to 4096 pixels. DICOM/PACS integration is not implemented.

The public repository includes the 5,712-image training dataset under `data/Training`, sourced from [Mars-Shot-X-Dataset-](https://github.com/Sanvitha174/Mars-Shot-X-Dataset-) at commit `35877710cd66c2dfb1cf577fdd0c3b4a61b1d083`. The repository maintainer confirmed redistribution permission and de-identification for this publication. EXIF fields are removed from the published copies, with image orientation retained; decoded pixels were verified unchanged. Preserve source attribution and do not use these images for clinical decisions.

## Requirements

- Python 3.11
- Node.js 24 (or the project-compatible Node version)
- Microsoft Edge for browser workflow tests
- A local model checkpoint and evaluation artifacts for inference
- The source dataset and generated index for visual search
- Ollama with `llama3.2:latest` for optional Chat and report-judge features

Model weights are not included in this repository. The dataset source and publication permission are documented above; follow the source attribution and use the images only for authorized research.

## Run locally

Open separate PowerShell terminals at the repository root.

### Install dependencies

```powershell
python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
```

### Start the API and frontend

For local development, start FastAPI and Vite:

```powershell
python -m uvicorn backend.main:app --reload --reload-dir backend --host 127.0.0.1 --port 8000 --no-access-log
npm --prefix frontend run dev
```

Open <http://127.0.0.1:5173>. Vite proxies API requests to FastAPI on port 8000.

To run the built frontend instead:

```powershell
npm --prefix frontend run build
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Open <http://127.0.0.1:8000>. API documentation is available at <http://127.0.0.1:8000/docs>.

### Prepare a clean local installation

The dataset is already included at `data/Training`. These steps audit it, train a checkpoint if needed, and build the visual-search index. Training downloads pretrained ImageNet weights and can regenerate evaluation artifacts; do not run it if you need to preserve an existing checkpoint or metrics.

```powershell
python -m backend.audit
# Run only if backend/baseline.pt is not already present.
python -u -m backend.train
python -m backend.search
npm --prefix frontend run build
```

Keep the generated checkpoint, manifest, split, metrics, dataset version, and search index from the same run together. The checkpoint, manifest, local database, and search index are intentionally excluded from Git.

## Optional local Ollama

Chat and report evaluation use Ollama when it is available. The API does not download models automatically.

```powershell
ollama serve
ollama pull llama3.2:latest
ollama list
```

Optional settings, applied when starting or restarting FastAPI:

```powershell
$env:OLLAMA_BASE_URL = "http://127.0.0.1:11434"
$env:OLLAMA_MODEL = "llama3.2:latest"
$env:OLLAMA_TIMEOUT = "90"
```

The backend restricts Ollama to loopback addresses. The report judge receives structured text and scores, not the uploaded image. See [the report-judge evaluation](reports/llm_judge_evaluation.md).

## Verify

Run backend tests and the frontend type check:

```powershell
python -m pytest backend/tests -q
npm --prefix frontend run typecheck
```

The browser workflow requires the built app at `http://127.0.0.1:8000`, the local dataset, and Microsoft Edge:

```powershell
npm --prefix frontend test
```

To include the live, multi-turn chat and retry checks, start Ollama with the configured model and run:

```powershell
$env:TEST_CHAT = "1"
npm --prefix frontend test
```

## Documentation

- [Product requirements (PRD)](docs/PRD.md)
- [Technical requirements (TRD)](docs/TRD.md)
- [Model card](MODEL_CARD.md) and [measured evaluation](reports/model_evaluation.md)
- [System architecture](reports/v2_architecture.md)
- [Limitations](reports/limitations.md)
- [Testing report](reports/v2_testing_report.md)
- [Batch protocol](reports/bulk_analysis.md)
- [Visual-search evaluation](reports/visual_search_evaluation.md)
- [CerebraChat evaluation](reports/neurochat_evaluation.md)
- [Report-judge evaluation](reports/llm_judge_evaluation.md)
- [Demo guide](reports/v2_hackathon_demo.md)
