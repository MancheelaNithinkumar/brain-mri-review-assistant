# NeuroBatch

Drop independent JPEG/PNG images. UI default 24, BATCH_LIMIT default 48 (1–100), BATCH_CHUNK default 4 (1–8). Each file must be single-frame, 32–4096 pixels per side and at most 8 MiB. Browser validation rejects invalid types and sizes as zero-byte slots. Pillow checks content before shared padded RGB preprocessing.

POST /api/v1/batches with {"count":4,"retain":false}. POST concatenated bytes to /api/v1/batches/{id}/chunks?offset=0 with X-Sizes listing comma-separated byte counts. Poll the job for ordered states. The browser submits the next chunk after processing. Two tasks at most are admitted. One lock serializes batch tensors. At most 32 jobs are held, with lazy expiry after an hour. Cancellation discards pending work but a running PyTorch call may finish. A corrupt file fails individually. A model error may affect a whole chunk. The queue clears on refresh. History has separate controls.

Forward time is apportioned across valid images. In one run of eight held-out images in two chunks, all eight completed in 0.243 s client time, 0.214 s server elapsed and 19.44 ms mean forward time per image. This is a single local observation.

CSV and JSON exports omit filenames and include all rows. Print reflects filters. Review + Grad-CAM reruns the selected image and creates a new ID. The judge is opt-in. Every category except notumor triggers the closer-review flag. All images require qualified radiologist review. No patient-level aggregation.
