# Development log

## Directory reorganization

Moved Vite, React, browser tests and npm files under frontend. Moved audit, training, checkpoint and manifest under backend. Updated path resolution, Docker build context exclusions and setup commands. Type checking, Vite build and all 20 backend tests passed. The Edge workflow passed on both the FastAPI production bundle and Vite proxy after API startup. Temporary servers stopped. No retraining or Docker build performed.

## Local report judge

Inspected Ollama via rtk ollama list and GET /api/tags. GPU discovery initially delayed responses. A schema probe succeeded after startup. Added backend/judge.py and integrated checkpoint identity and Grad-CAM status in backend/main.py. No training or weight changes. Updated src.tsx and workflow.mjs. A live model emitted “No issues found.” as an issue, so the parser filters specific empty-list phrases. Added backend/tests/test_judge.py and documented configuration and live observations in README, testing_report and llm_judge_evaluation. Ran rtk python -m pytest backend/tests -q --disable-warnings, strict tsc, Vite build and Edge with TEST_JUDGE enabled. All 20 tests and the live workflow passed. Model judgments remain variable.

0. Inspected empty workspace with rtk git status -sb, rtk pip list, rtk python -V, rtk node -v, rtk nvidia-smi and PowerShell hardware queries. Created environment_audit.md. CPU-only Torch led to frozen feature extraction.
1. Ran rtk git clone --depth 1 for the supplied repository and rtk python audit.py. Created audit.py, manifest.json, dataset_audit.md, dataset_statistics.json, class_distribution.png and sample_images.png. All 5712 decoded. Repeated audit after adding true formats and metadata caveats. No patient mapping or license file.
2. Created backend/model.py and train.py. Initial JPEG frame attribute failure fixed using a single-frame fallback. Split recorded in split.json with disjoint groups.
3. Ran rtk python -u train.py. Saved baseline.pt, history.json, metrics.json and model_evaluation.md. Selected epoch 17 of 24 runs through the training features, zero-based. Accuracy 94.22%, macro F1 94.04%, 23 ms CPU forward. No latency target or validation evidence justifies a second expensive model here. ResNet50 and MobileNetV3 remain unbenchmarked. Seven tumor-labeled images mapped to notumor. Meningioma had the lowest recall.
4–6. Created backend/main.py, requirements.txt and Dockerfile. Shared summary generation and Grad-CAM in the explanation response. Started rtk python -m uvicorn backend.main:app --host 127.0.0.1 --no-access-log. Checkpoint and endpoint tests passed.
7. Installed React stack with rtk npm install. Created package files, index.html, src.tsx, style.css and vite.config.mjs. Ran rtk npx vite build and strict tsc. Formatted with Prettier and local Ruff after locating the installed executable. Build size warning remains.
8. Added backend/tests/test_flow.py and workflow.mjs. Ran pytest and Edge checks documented in testing_report.md. Inspector body eviction and intercepted upload rejection led to checking native HTTP status and rendered content directly. Narrowed ambiguous heading selector. Standalone browser rerun passed.
9–10. Created README, MODEL_CARD, system_architecture, limitations, testing_report, development_log and demo script. Browser path verified. Live presentation and Docker build untested.
