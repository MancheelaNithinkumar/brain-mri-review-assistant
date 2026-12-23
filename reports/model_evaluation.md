# Held-out image evaluation

Rows are true classes, columns predicted. Macro one-vs-rest AUC. Warm CPU forward mean over 30 calls. Multiclass Brier score sums squared probability errors per image. No clinical calibration established.

~~~json
{
  "glioma": {
    "precision": 0.9406392694063926,
    "recall": 0.9363636363636364,
    "f1-score": 0.9384965831435079,
    "support": 220.0
  },
  "meningioma": {
    "precision": 0.8810572687224669,
    "recall": 0.8928571428571429,
    "f1-score": 0.8869179600886918,
    "support": 224.0
  },
  "notumor": {
    "precision": 0.9736842105263158,
    "recall": 0.9773584905660377,
    "f1-score": 0.975517890772128,
    "support": 265.0
  },
  "pituitary": {
    "precision": 0.9666666666666667,
    "recall": 0.9547325102880658,
    "f1-score": 0.9606625258799172,
    "support": 243.0
  },
  "accuracy": 0.9422268907563025,
  "macro avg": {
    "precision": 0.9405118538304605,
    "recall": 0.9403279450187207,
    "f1-score": 0.9403987399710613,
    "support": 952.0
  },
  "weighted avg": {
    "precision": 0.9424619571982276,
    "recall": 0.9422268907563025,
    "f1-score": 0.9423236409610005,
    "support": 952.0
  },
  "matrix": [
    [
      206,
      13,
      1,
      0
    ],
    [
      11,
      200,
      5,
      8
    ],
    [
      1,
      5,
      259,
      0
    ],
    [
      1,
      9,
      1,
      232
    ]
  ],
  "classes": [
    "glioma",
    "meningioma",
    "notumor",
    "pituitary"
  ],
  "auc": 0.9942974829921355,
  "latency_ms": 23.010436666663736,
  "brier": 0.0853260140802105,
  "selected_epoch": 17
}
~~~