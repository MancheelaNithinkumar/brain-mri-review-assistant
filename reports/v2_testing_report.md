# V2 verification

Verification performed on 24 December 2026. No classifier training or model-weight changes were made during these checks.

| Check | Result |
|---|---|
| `python -m pytest backend/tests -q` | 37 passed; one existing pytest/AnyIO deprecation warning |
| `TEST_CHAT=1 npm --prefix frontend test` | Passed against the local app and Ollama; exercised the nine-question chat conversation, unsafe-output checks, detail/simple follow-ups, retry, and responsive-layout assertions |
| Frontend strict TypeScript check | Passed in the preceding UI verification |
| Frontend production build | Passed in the preceding UI verification; Vite reported existing bundle-size and dependency-module-directive warnings |

The backend tests cover image validation, inference/report behavior, batch state, search-index validation, history retention and deletion, chat safety and context, and report-judge behavior.

The live browser workflow uploaded a held-out JPEG and removed the generated test analysis after completion. The chat test verified that replies stay relevant and that unsupported patient-specific claims are not displayed. DICOM parsing, PACS integration, clinical validation, external validation, and multi-user deployment were not tested or implemented.

Browser tests do not establish clinical safety or comprehensive accessibility. See the [model card](../MODEL_CARD.md), [limitations](limitations.md), [visual-search evaluation](visual_search_evaluation.md), and [CerebraChat evaluation](neurochat_evaluation.md).
