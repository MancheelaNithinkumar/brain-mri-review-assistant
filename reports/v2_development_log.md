# V2 development summary

The application is organized as a React frontend under `frontend/` and a FastAPI backend under `backend/`. The backend retains the four-class EfficientNet-B0 workflow and adds bounded batch processing, optional local history retention, a training-partition visual-search index, context-aware CerebraChat, and optional structured report evaluation.

The frontend provides the dashboard, single-image review, batch workflow, history, visual search, chat, model-performance views, settings, and informational pages. Uploaded images are accepted as single-frame JPEG or PNG; DICOM/PACS support is not part of this implementation.

The model, source dataset, generated manifest, SQLite database, and similarity index remain local and are excluded from version control. Testing details and known limitations are recorded in the [verification report](v2_testing_report.md), [model card](../MODEL_CARD.md), and [limitations](limitations.md).
