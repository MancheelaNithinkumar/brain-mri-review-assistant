import random, json, time
from .paths import CHECKPOINT, MANIFEST, REPORTS, ROOT
import numpy as np
from sklearn import metrics
from sklearn.model_selection import StratifiedGroupKFold
from backend.model import classes, config, decode, normalize, network, torch, nn
from torchvision.transforms.functional import adjust_brightness

seed = 42
torch.manual_seed(seed)
random.seed(seed)
np.random.seed(seed)
rows = json.loads(MANIFEST.read_text())
y = torch.tensor([classes.index(r[1]) for r in rows])
groups = np.array([r[2] for r in rows])
folds = [
    b
    for _, b in StratifiedGroupKFold(6, shuffle=True, random_state=seed).split(
        rows, y.numpy(), groups
    )
]
test, val, *rest = folds
train = np.concatenate(rest)
parts = dict(train=train, validation=val, test=test)
assert sum(len(set(groups[i])) for i in parts.values()) == len(set(groups))
(REPORTS / "split.json").write_text(
    json.dumps({k: v.tolist() for k, v in parts.items()})
)
net = network(True)


@torch.no_grad()
def features(ids, augment=False):
    result = []
    for chunk in np.array_split(ids, (len(ids) + 15) // 16):
        batch = []
        for i in chunk:
            im = decode(ROOT / rows[i][0])
            if augment:
                im = adjust_brightness(im, random.uniform(0.9, 1.1))
            batch.append(normalize(im))
        result.append(net.avgpool(net.features(torch.stack(batch))).flatten(1))
    return torch.cat(result)


print("Extracting", list(map(len, parts.values())), flush=True)
x = torch.cat([features(train), features(train, True)])
target = y[train].repeat(2)
v = features(val)
head = net.classifier
opt = torch.optim.AdamW(head.parameters(), lr=0.003)
scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(opt, patience=2)
loss = nn.CrossEntropyLoss(weight=len(target) / 4 / target.bincount())
best = float("inf")
history = []
for epoch in range(40):
    for idx in torch.randperm(len(x)).split(128):
        opt.zero_grad()
        objective = loss(head(x[idx]), target[idx])
        objective.backward()
        opt.step()
    with torch.no_grad():
        score = loss(head(v), y[val]).item()
    history.append(score)
    scheduler.step(score)
    if score < best:
        best = score
        selected = epoch
        torch.save(
            dict(state=net.state_dict(), config=config, epoch=epoch, seed=seed),
            CHECKPOINT,
        )
    elif epoch - selected >= 6:
        break
net.load_state_dict(torch.load(CHECKPOINT, weights_only=True)["state"])
with torch.no_grad():
    prob = head(features(test)).softmax(1).numpy()
    sample = normalize(decode(ROOT / rows[test[0]][0]))[None]
    net(sample)
    start = time.perf_counter()
    for _ in range(30):
        net(sample)
    latency = (time.perf_counter() - start) * 1000 / 30
actual = y[test].numpy()
pred = prob.argmax(1)
report = metrics.classification_report(
    actual, pred, target_names=classes, output_dict=True, zero_division=0
)
report.update(
    matrix=metrics.confusion_matrix(actual, pred).tolist(),
    classes=classes,
    auc=float(metrics.roc_auc_score(actual, prob, multi_class="ovr")),
    latency_ms=latency,
    brier=float(((prob - np.eye(4)[actual]) ** 2).sum(1).mean()),
    selected_epoch=selected,
)
(REPORTS / "history.json").write_text(
    json.dumps(
        dict(
            validation_loss=history,
            seed=seed,
            optimizer="AdamW",
            lr=0.003,
            batch=128,
            patience=6,
            max_epochs=40,
            config=config,
        ),
        indent=2,
    )
)
(REPORTS / "metrics.json").write_text(json.dumps(report, indent=2))
(REPORTS / "model_evaluation.md").write_text(
    "# Held-out image evaluation\n\nRows are true classes, columns predicted. Macro one-vs-rest AUC. Warm CPU forward mean over 30 calls. Multiclass Brier score sums squared probability errors per image. No clinical calibration established.\n\n~~~json\n"
    + json.dumps(report, indent=2)
    + "\n~~~"
)
print(report)
