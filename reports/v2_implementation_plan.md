# V2 implementation plan

This plan tracks the local research-prototype implementation. Product scope and non-goals are defined in the [PRD](../docs/PRD.md); architecture and operational constraints are defined in the [TRD](../docs/TRD.md).

## Workstreams

1. Organize the React application and FastAPI services into clear frontend and backend packages.
2. Preserve the existing classifier while exposing image analysis, report output, and measured evaluation data.
3. Add bounded batch processing with per-image state, cancellation, and export.
4. Build a training-partition-only visual similarity index and measure it against the held-out split.
5. Add local summary history, explicit retention controls, cleanup, and privacy boundaries.
6. Add context-aware chat and optional structured report evaluation through a local Ollama service.
7. Verify core browser flows, failure states, responsive layouts, and documented limitations.

## Acceptance

- The original classifier and its evaluation artifacts remain identifiable and reproducible.
- API inputs and workloads have explicit size and concurrency bounds.
- Optional language-model features remain separate from image inference and fail clearly when unavailable.
- Research-only limitations, data handling, and non-clinical scope are documented.
- Backend tests, frontend type checking/build, and the applicable browser workflow pass.

## Explicitly out of scope

DICOM/PACS, clinical deployment, user authentication, multi-user isolation, tumor segmentation, and treatment or diagnostic recommendations are not implemented.
