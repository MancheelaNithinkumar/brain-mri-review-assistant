# EfficientNet-B0 baseline

Intended for a local demonstration of four image categories. A qualified radiologist must make the clinical assessment. No interpretation of patient health, tumor extent or urgency is supported.

The audit covers only the supplied Training tree. Use six stratified similarity-group folds with seed 42. Hold out fold zero for testing and one for validation. The other four folds train the classifier. Repeated files retain their weight within each partition. The largest class has 1.21 times as many examples as the smallest. Inverse training counts weight cross-entropy.

Pillow applies EXIF orientation, converts to RGB and scales to fit a black 224 square using bilinear interpolation. Normalize with ImageNet means and standard deviations recorded in history.json. Fixed torchvision ImageNet features avoid repeated CPU backbone passes. Cache one original and one brightness-adjusted view per training image with multiplier sampled uniformly from 0.9 to 1.1. Validation and test views are unchanged.

Fit a linear head with AdamW, reduce learning rate on validation loss plateau after patience two, save the lowest weighted validation loss, stop after six unimproved epochs or 40 total. Epoch indices start at zero. See reports/model_evaluation.md for held-out results. Do not tune on those results.

Grad-CAM uses spatial mean target-logit gradients over the final feature tensor, a rectified weighted sum, bilinear interpolation and per-image maximum scaling. Bright areas can include artifacts. A zero map carries no positive signal. Maps cannot be compared quantitatively across images.
