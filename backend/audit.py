from .paths import MANIFEST, REPORTS, ROOT
from collections import Counter
import json, hashlib
from PIL import Image, ImageOps
import numpy as np
from scipy.fft import dctn
import matplotlib.pyplot as plt

out = REPORTS
rows = []
errors = []
samples = {}
for p in sorted((ROOT / "data/Training").rglob("*")):
    if not p.is_file():
        continue
    try:
        raw = p.read_bytes()
        with Image.open(p) as im:
            im.load()
            a = dctn(np.array(im.convert("L").resize((32, 32)), float))[:8, :8]
            h = int.from_bytes(np.packbits(a > np.median(a)).tobytes(), "big")
            label = p.parent.name
            if label not in samples:
                samples[label] = ImageOps.pad(im.convert("RGB"), (224, 224))
            rows.append(
                [
                    p.relative_to(ROOT).as_posix(),
                    label,
                    hashlib.sha256(raw).hexdigest(),
                    h,
                    str(im.size),
                    im.mode,
                    p.suffix,
                    len(im.getexif()),
                    im.format,
                ]
            )
    except Exception as e:
        errors.append([str(p), str(e)])
groups = list(range(len(rows)))


def root(i):
    while groups[i] != i:
        i = groups[i]
    return i


pairs = 0
for i, r in enumerate(rows):
    for j in range(i):
        if (r[3] ^ rows[j][3]).bit_count() <= 4:
            groups[root(i)] = root(j)
            pairs += 1
counts = Counter(root(i) for i in range(len(rows)))
stats = {
    k: Counter(r[i] for r in rows)
    for i, k in enumerate(
        [
            "paths",
            "classes",
            "sha",
            "hash",
            "dimensions",
            "modes",
            "extensions",
            "exif_fields",
            "formats",
        ]
    )
    if i in (1, 4, 5, 6, 7, 8)
}
stats.update(
    total=len(rows),
    errors=errors,
    exact_excess=len(rows) - len(set(r[2] for r in rows)),
    similar_pairs=pairs,
    multi_groups=sum(n > 1 for n in counts.values()),
)
(out / "dataset_statistics.json").write_text(json.dumps(stats, indent=2))
MANIFEST.write_text(
    json.dumps([[r[0], r[1], root(i)] for i, r in enumerate(rows)])
)
plt.bar(list(samples), list(stats["classes"].values()))
plt.ylabel("Decoded files")
plt.savefig(out / "class_distribution.png")
fig, axes = plt.subplots(1, 4, figsize=(10, 3))
for ax, (name, img) in zip(axes, samples.items()):
    ax.imshow(img)
    ax.set_title(name)
    ax.axis("off")
fig.savefig(out / "sample_images.png")
dims = stats.pop("dimensions")
report = f"""# Dataset audit
Sanvitha174/Mars-Shot-X-Dataset- @ 35877710cd66c2dfb1cf577fdd0c3b4a61b1d083 contains only Training/<category>. No validation, test, documentation or license file. Verify rights before distribution. Tr-... serial filenames provide no verified patient or scan mapping. Treat files as individual 2D views. Complete studies and patient independence cannot be established.

{len(dims)} distinct sizes. Most common {dims.most_common(5)}. Full histogram in dataset_statistics.json.
Exact excess counts repeated SHA256 files beyond first. Similar pairs include identical images. Group connected 64-bit DCT median hashes within four bits. Similarity is approximate and may miss related slices or merge unrelated images.

The largest category has {max(stats['classes'].values())/min(stats['classes'].values()):.2f} times the smallest count. Some EXIF tags include author or description fields. De-identification is unverified.

~~~json
{json.dumps(stats, indent=2)}
~~~
"""
(out / "dataset_audit.md").write_text(report)
print(report)
