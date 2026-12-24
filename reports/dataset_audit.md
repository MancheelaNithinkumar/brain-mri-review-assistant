# Dataset audit
Sanvitha174/Mars-Shot-X-Dataset- @ 35877710cd66c2dfb1cf577fdd0c3b4a61b1d083 contains only Training/<category>. No validation, test, documentation or license file is included upstream. The repository maintainer confirmed redistribution permission and de-identification for this publication. Published copies strip EXIF fields except orientation; decoded pixels were verified unchanged. Pixel-level identifying marks have not been independently assessed. Tr-... serial filenames provide no verified patient or scan mapping. Treat files as individual 2D views. Complete studies and patient independence cannot be established.

382 distinct sizes. Most common [('(512, 512)', 3955), ('(225, 225)', 268), ('(630, 630)', 77), ('(236, 236)', 53), ('(201, 251)', 43)]. Full histogram in dataset_statistics.json.
Exact excess counts repeated SHA256 files beyond first. Similar pairs include identical images. Group connected 64-bit DCT median hashes within four bits. Similarity is approximate and may miss related slices or merge unrelated images.

The largest category has 1.21 times the smallest count. Some EXIF tags include author or description fields. De-identification is unverified.

~~~json
{
  "classes": {
    "glioma": 1321,
    "meningioma": 1339,
    "notumor": 1595,
    "pituitary": 1457
  },
  "modes": {
    "RGB": 3236,
    "L": 2472,
    "RGBA": 3,
    "P": 1
  },
  "extensions": {
    ".jpg": 5712
  },
  "exif_fields": {
    "0": 5690,
    "6": 6,
    "3": 13,
    "5": 1,
    "4": 1,
    "7": 1
  },
  "formats": {
    "JPEG": 5707,
    "PNG": 5
  },
  "total": 5712,
  "errors": [],
  "exact_excess": 191,
  "similar_pairs": 3961,
  "multi_groups": 803
}
~~~
