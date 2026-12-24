from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ROOT = BACKEND.parent
CHECKPOINT = BACKEND / "baseline.pt"
MANIFEST = BACKEND / "manifest.json"
REPORTS = ROOT / "reports"
DIST = ROOT / "frontend" / "dist"