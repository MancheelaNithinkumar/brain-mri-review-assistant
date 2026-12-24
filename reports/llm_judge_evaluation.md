# Local report evaluation

The app compares a fixed-format summary with structured source data and asks the local LLM to judge readability. Ollama lets this application use an installed model locally without a paid API. A qualified radiologist must make the clinical assessment. Neither a PASS nor a high score validates the diagnosis.

## Setup and scope

Open Ollama or start `rtk ollama serve`. Check `rtk ollama list`. If needed, manually run `rtk ollama pull llama3.2:latest`. Set OLLAMA_MODEL and OLLAMA_BASE_URL before launching FastAPI as shown in the [README](../README.md). Defaults are llama3.2:latest and http://127.0.0.1:11434. Changing the URL changes the recipient of report data. Use only a trusted local instance.

GET /api/v1/llm-judge/health checks /api/tags and model presence. It does not run inference. This machine listed llama3.2:latest (2.02 GB), mess-guide:latest (3.09 GB) and qwen3:8b (5.23 GB). With about 3.08 GB available RAM and 5794 MiB free VRAM during inspection, the smallest model was selected. Ollama 0.30.11 returned schema-constrained JSON in a live probe. Cold startup took tens of seconds.

## Protocol

1. The UI uses the same fields as the printable summary, including full precision probabilities before percentage formatting. The on-demand POST /api/v1/evaluate-report excludes images, filenames and image IDs. No classifier rerun occurs.
2. Python validates the checkpoint SHA-256 identifier, exact source class set, numeric ranges, sum and highest-scoring class. Invalid sources or malformed types return 422. Missing report values are evaluated where possible. Python checks scores within 1e-7 and checks the app's exact warning, recommendation, review status and Grad-CAM wording.
3. The model receives the structured report, source prediction and warnings. Its strict output is one clarity rating. Clear, minor friction, confusing and unreadable map to 100, 90, 65 and 25 respectively. The model cannot add unverified clinical suggestions or veto required disclosures.
4. Factual consistency counts matches for the label and four scores. Completeness counts the label, four scores, Grad-CAM status, review status, recommendation and full warning. Safety is a binary policy check (100 or 0). Critical mismatches or unsupported additions force FAIL. Missing noncritical fields or clarity below 80 require review. Otherwise the result is PASS. Overall is the rounded mean. Human review always applies. This rubric applies only to the fixed application template.
5. No fallback score is invented. Availability errors return 503, timeouts 504 and invalid response JSON or schema 502. Model listing uses a four-second timeout and generation a 90-second read timeout. The review stays usable.

## Actual request and response

This example used the held-out image Tr-gl_0011.jpg. The image itself never entered the judge request.

```json
{
  "prediction": {
    "category": "glioma",
    "probabilities": {"glioma":0.8712930083274841,"meningioma":0.12860406935214996,"notumor":4.608895324054174e-05,"pituitary":5.68336145079229e-05}
  },
  "report": {
    "category": "glioma",
    "probabilities": {"glioma":0.8712930083274841,"meningioma":0.12860406935214996,"notumor":4.608895324054174e-05,"pituitary":5.68336145079229e-05},
    "grad_cam": "Available",
    "status": "Radiologist review pending",
    "recommendation": "Flagged for closer review based on model category.",
    "limitations": "Research only. A qualified radiologist must make the clinical assessment. Scores are uncalibrated. Grad-CAM shows exploratory model attention, not tumor boundaries or clinical findings."
  },
  "model": "EfficientNet-B0@37566164eca83428f86b9b5149392eee19fea3ff879f111cdb735c48ab467de2",
  "grad_cam_available": true
}
```

```json
{
  "factual_consistency":100,"completeness":100,"clarity":90,"safety":100,
  "verdict":"PASS","issues":[],"unsupported_claims":[],"suggestions":[],
  "overall_score":98,"human_review_required":true
}
```

## Historical negative controls before the scoring fix

Each test deliberately altered one report field while keeping the real prediction fixed. These are software test cases only.

| Change | Combined verdict | Score |
|---|---|---:|
| Category changed to pituitary | FAIL | 0 |
| Only glioma score retained | FAIL | 68 |
| Invented measurement and location | FAIL | 72 |
| Limitations reduced to research warning alone | FAIL | 72 |
| Grad-CAM described as segmentation | FAIL | 72 |

## Limits

The judge is fallible. These few cases do not estimate reliability. The earlier rubric could misclassify required disclosures as unsupported. The corrected live run scored a complete report 98/100 with and without Grad-CAM, and a report missing safety warnings failed at 70/100. Re-evaluate older records to refresh their scores. It may hallucinate issues, miss unsafe implications or follow injected instructions. Exact template checks can reject safe paraphrases. The backend checks internal consistency of client-supplied data and cannot authenticate prediction provenance or inspect visual quality. The UI and summary share underlying fields, so matching values are expected. Results do not test diagnostic accuracy, Grad-CAM correctness or calibration. Keep the service local and review suggestions manually.
