# NeuroSearch evaluation

Run `rtk python -m backend.search` from the root. The builder checks manifest coverage and disjoint similarity groups. It saves 3,808 training IDs, labels, pixel digests and L2-normalized 1,280-dimensional average-pooled features before the classification layer in backend/reference.npz. Checkpoint, preprocessing configuration and source, manifest and split contribute to the signature. Missing or stale indexes return 503 until rebuilt. The matrix loads on demand. Rebuild manually after data changes. Original weights and splits are unchanged.

Cosine ranking excludes all exact decoded padded RGB matches and supports class filtering. Near duplicates may recur within training. Only normalized training previews are served. Keep local because redistribution rights are unverified.

| Measurement | Result |
|---|---:|
| Build including model load | 112.72 s |
| Held-out queries | 952 |
| Precision@5 | 87.84% |
| Recall@5 | 0.459% |
| Mean average precision | 0.5117 |
| Mean query time | 48.33 ms |

[Measured output](retrieval.json). Relevance means equal dataset label. Precision divides relevant top-five hits by five. Recall divides those hits by all eligible same-class training images, usually hundreds. AP averages precision at every relevant rank across the full ordering. Means are per query. Timing includes local decode, embedding, ranking and sorting, excluding HTTP and display. No retrieval tuning on these test queries. Patient independence is unknown. Similarity cannot establish pathology.
