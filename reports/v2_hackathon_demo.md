# Four-minute jury demonstration

Prepare the local app, Ollama and reference index using the [README](../README.md). Only show legally permitted, visually checked and de-identified MRI images. Do not redistribute training data.

1. **0:00–0:30** Open Dashboard. Explain the goal of reviewing independent research slices. Point out the measured test accuracy, model status and patient independence warning.
2. **0:30–1:05** Upload a permitted JPEG or PNG. Compare the four scores, original and heatmap. Adjust opacity. Explain that attention cannot outline a tumor. Open the summary and evaluate the report. Read the actual verdict and distinguish text consistency from clinical accuracy.
3. **1:05–1:45** Use Find similar MRI. Select K=5, compare references and explain the training-only index. Mention 87.84% precision@5 by dataset label. Similarity does not prove shared pathology.
4. **1:45–2:20** Ask CerebraChat about the references and then compare glioma and meningioma. Show both NCI citations. If Ollama is down, show the status and continue with independent tools.
5. **2:20–3:00** Run a small mixed batch. Show per-file failures, distribution and CSV export. Generate one overlay on demand. Open History and demonstrate the retention setting without deleting existing records.
6. **3:00–3:35** Open Settings and explain optional local retention. Return to the judge to discuss report quality and human oversight.
7. **3:35–4:00** Open Model Performance. Point out the seven tumor-labeled test images classified as no tumor and unknown patient independence. Close by explaining why qualified radiologist review is mandatory.
