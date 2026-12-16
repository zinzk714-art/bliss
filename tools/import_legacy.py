"""Restore local textures from your existing BLISS v0.5 HTML."""
import base64
import re
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit('Usage: python tools/import_legacy.py path/to/v0.5.html')
source = Path(sys.argv[1]).read_text(encoding="utf-8")
images = re.findall(r'data:image/([^;]+);base64,([A-Za-z0-9+/=]+)', source)
if len(images) != 6 or [kind for kind, _ in images] != ['jpeg', 'jpeg', 'jpeg', 'png', 'png', 'png']:
    raise SystemExit('Unexpected image layout; use the original v0.5 file.')
assets = Path(__file__).resolve().parents[1] / 'assets'
assets.mkdir(exist_ok=True)
for name, (_, data) in zip(['photo.jpg', 'sky.jpg', 'mask.png', 'clouds.png', 'noise.png'], images[1:]):
    (assets / name).write_bytes(base64.b64decode(data, validate=True))
print('Local textures restored.')
