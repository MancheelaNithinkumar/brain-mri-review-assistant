import torch
from torch import nn
from torchvision import models, transforms
from PIL import Image, ImageOps

torch.set_num_threads(4)
classes = ["glioma", "meningioma", "notumor", "pituitary"]
config = dict(
    classes=classes,
    size=224,
    mean=[0.485, 0.456, 0.406],
    std=[0.229, 0.224, 0.225],
    padding="black",
)
normalize = transforms.Compose(
    [transforms.ToTensor(), transforms.Normalize(config["mean"], config["std"])]
)


def decode(stream):
    with Image.open(stream, formats=["JPEG", "PNG"]) as im:
        if min(im.size) < 32 or max(im.size) > 4096 or getattr(im, "n_frames", 1) != 1:
            raise ValueError("Unsupported dimensions")
        return ImageOps.pad(
            ImageOps.exif_transpose(im).convert("RGB"),
            (224, 224),
            Image.Resampling.BILINEAR,
        )


def network(pretrained=False):
    net = models.efficientnet_b0(
        weights=models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
    )
    net.classifier = nn.Linear(1280, len(classes))
    return net.eval()
