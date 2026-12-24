# CerebraChat

The browser sends an analysis ID and a question. The server resolves stored model scores, version, summary, Grad-CAM status, judge verdict and score, latest linked search and measured test context. Extra prediction fields are rejected. No images, filenames or DICOM metadata enter the prompt. Never type identifying information.

Llama 3.2 selects a topic using constrained JSON. Explicit terms resolve common intents. The server assembles replies from approved text and actual fields. Sentence records and sources stream via NDJSON after topic selection. Raw model tokens are never rendered. Stop aborts the request and the server monitors disconnects while waiting. Conversation lists are page-local. Questions are interpreted independently with selected analysis context. This limits open-ended dialogue and prevents invented prose reaching the UI.

Local term retrieval covers two paraphrased entries checked 24 December 2026. [Glioma](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/glioma) and [meningioma](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/meningioma) were originally published by the National Cancer Institute. See [NCI reuse terms](https://www.cancer.gov/policies/copyright-reuse). No external lookup occurs at runtime. Unsupported questions can be declined or misrouted.

The existing llama3.2:latest service handled the live comparison and the application returned both citations. Edge verified linked search to chat. Tests covered refusals, injection, authoritative context, missing data, invalid payloads, separate prompt and schema, timeout and offline cases. This is engineering verification only.

Shared httpx transport allows loopback only and one generation. A waiting judge has priority for up to ten seconds. Busy requests return 429, timeouts 504, unavailable models 503 and malformed structures 502. The original judge retains its own prompt and veto rules. A qualified radiologist must make the clinical assessment.
