# Local architecture

backend/audit.py → backend/manifest.json → backend/train.py → backend/baseline.pt and evaluation files. The manifest stores path, label and connected group ID. Training and inference share backend/model.py. Local FastAPI loads the state dictionary at startup and serves the Vite production bundle from frontend/dist.

GET /health reports readiness. GET /api/v1/model-info returns the preprocessing contract. GET /api/v1/metrics returns held-out statistics. POST /api/v1/predict or /api/v1/explain accepts the raw JPEG or PNG body with corresponding Content-Type, up to 8 MiB. Send one single-frame image with each dimension between 32 and 4096. The decoder checks actual format. HTTP 413, 415, 422 and 503 cover size, type, decoding and missing weights.

Both routes return a random image ID, argmax category, softmax probabilities, review status, category-based recommendation and limitations. Explain also returns three PNG data URLs. The browser uses explain once per analysis. Summary and review share that response. No second inference or generated clinical prose.

Uploads are processed in memory. The browser retains results until refresh and lists the five most recent. Print output can persist on the user's machine. Counts cover the current tab only. No patient record system or clinician sign-off is implemented.
