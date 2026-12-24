# CerebraIQ Product Requirements

**Status:** Research prototype · **Intended use:** Local demonstration and research workflow support; not for clinical use.

## 1. Product overview

CerebraIQ is a local application for exploring brain-MRI image-classification outputs and related research tools. It combines a four-class image classifier with optional visual explanations, measured evaluation results, visual similarity search, batch processing, structured report review, and a context-aware chat interface.

The application does not diagnose, exclude disease, recommend treatment, or replace a radiologist. Model labels and scores are research outputs that require qualified human interpretation.

## 2. Users and needs

- **Researcher or student:** inspect model outputs, evaluation results, and documented limitations.
- **Demonstration operator:** show a repeatable, locally run workflow using authorized, de-identified sample images.
- **Qualified radiologist:** provide the clinical assessment independently; the app is not a clinical decision system.

## 3. Goals

1. Make model outputs and their limitations visible and understandable.
2. Keep image analysis and optional language-model features on the local machine by default.
3. Provide reproducible research utilities without presenting them as clinical evidence.
4. Make failure states, unavailable services, and retained data clear to the operator.

## 4. Functional requirements

### FR-1: Single-image analysis

- Accept a single-frame JPEG or PNG image up to 8 MiB.
- Reject unsupported content types, invalid images, and images outside supported dimensions.
- Return the model's top category, relative class scores, and analysis status.
- When available, show an optional Grad-CAM explanation and clearly state that it is not a tumor boundary or diagnosis.

**Acceptance:** valid supported images produce a result; invalid/oversized inputs produce an explicit error; the UI labels output as a model result and presents the radiologist-review warning.

### FR-2: Evaluation and limitations

- Present measured held-out evaluation metrics separately from an individual image result.
- Describe the evaluation split and known limitations, including unknown patient independence and observed false-negative examples.
- Do not imply that dataset-level metrics predict an individual's outcome.

**Acceptance:** evaluation values come from the checked-in evaluation report; caveats remain visible in model-performance and research-use messaging.

### FR-3: Visual similarity search

- Search a locally generated reference index built from the training partition.
- Allow bounded result counts and optional label filtering.
- Exclude the exact query image from its own results where the digest matches.
- Explain that image similarity is not evidence of shared disease or pathology.

**Acceptance:** the API reports an unavailable or stale index explicitly and does not silently build it during a query.

### FR-4: Batch analysis

- Accept bounded groups of supported images and report row-level state, errors, and results.
- Allow cancellation and cleanup, and support tabular export.
- Keep per-file failures distinct from successful rows.

**Acceptance:** invalid files fail individually; valid rows continue; the configured server limits are enforced.

### FR-5: History and retention

- Keep summaries in memory by default.
- Persist summaries to local SQLite only after an explicit user choice.
- Provide deletion of an individual summary and global history cleanup.
- Avoid retaining the original uploaded image in analysis summaries.

**Acceptance:** history can be listed, opened, deleted, and cleared; the user-facing interface explains the persistence choice and shared-server cleanup behavior.

### FR-6: CerebraChat

- Answer questions using the selected analysis context and curated educational notes.
- Keep recent conversation turns so follow-up questions can be interpreted in context.
- Distinguish model labels and relative scores from clinical findings.
- Refuse diagnosis, treatment, unsupported patient-specific findings, and requests to infer findings from image pixels.
- Show verified sources for retrieved educational content when available.

**Acceptance:** unsafe or unsupported generated text is not shown; safe fallbacks stay relevant to the question; health readiness and request failures are communicated to the user.

### FR-7: Structured report review

- Optionally evaluate structured report text and scores with a configured local Ollama model.
- Keep report-quality evaluation separate from classifier accuracy and clinical correctness.
- Do not send the uploaded image to the report judge.

**Acceptance:** when Ollama is unavailable or busy, report evaluation fails clearly while the core image-review features remain usable.

## 5. Non-functional requirements

- **Privacy:** bind the local service to loopback by default; do not enable public access without authentication, authorization, and a privacy review.
- **Data minimization:** do not persist image bytes as part of history summaries; use opt-in local retention for summary records.
- **Safety:** communicate research-only status and radiologist oversight at relevant decision points.
- **Reliability:** bound upload size, batch sizes, queue work, and model requests; expose unavailable-service states.
- **Usability:** provide keyboard-accessible controls, responsive layouts, and readable status/error messages.
- **Reproducibility:** keep model, preprocessing, data split, and evaluation artifacts version-consistent.

## 6. Out of scope

- Diagnosis, triage, treatment recommendations, or clinical decision support.
- DICOM ingestion, PACS integration, or a clinical imaging viewer.
- Authentication, multi-user isolation, cloud storage, or production deployment.
- Segmentation, tumor measurement, patient-level outcome prediction, or clinical calibration.
- Claims of regulatory clearance or clinical validation.

## 7. Success criteria

- Backend regression tests pass.
- Frontend strict type checking and production build pass.
- The browser workflow completes the core image-review flow without uncaught page errors or horizontal overflow at tested widths.
- The optional chat flow passes topic-relevance, follow-up, and safety checks with the local model available.
- Known model and dataset limitations remain documented alongside reported metrics.

See the [model card](../MODEL_CARD.md), [limitations](../reports/limitations.md), and [testing report](../reports/v2_testing_report.md) for measured evidence.
