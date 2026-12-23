# NeuroScan-AI

Local research prototype for the Mars Shot X hackathon. A qualified radiologist must make the clinical assessment. Use only de-identified images with permission. The app has no authentication. Keep it on loopback.

## Run from the workspace root

Python 3.11 and Node 24 were used. With the existing baseline.pt and reports/metrics.json, skip dataset acquisition and training. On a clean machine use a Python virtual environment and these commands.

```powershell
rtk python -m pip install -r backend/requirements.txt
rtk git clone https://github.com/Sanvitha174/Mars-Shot-X-Dataset-.git data
rtk git -C data checkout 35877710cd66c2dfb1cf577fdd0c3b4a61b1d083
rtk python audit.py
rtk python -u train.py
rtk npm ci
rtk npx vite build
rtk python -m uvicorn backend.main:app --host 127.0.0.1 --no-access-log
```

Open http://127.0.0.1:8000. The first training run needs internet for ImageNet weights. Rebuilding regenerates local artifacts. Keep checkpoint, split, manifest, history and metrics together. Restart the API after training. Only load trusted checkpoints. For development use rtk npx vite in another terminal.

## Verify

From another terminal with dataset and Edge installed, run the checks below. The browser test uses the first held-out file. Use reports/split.json as zero-based indices into manifest.json.

```powershell
rtk python -m pytest backend/tests -q
rtk npx tsc --noEmit --strict --skipLibCheck --jsx react-jsx --moduleResolution bundler --module esnext --target es2022 src.tsx
rtk node workflow.mjs
```

See [model card](MODEL_CARD.md), [evaluation](reports/model_evaluation.md), [architecture](reports/system_architecture.md), [testing](reports/testing_report.md) and [demo](reports/demo.md). No redistribution rights assumed for images or derived artifacts.
