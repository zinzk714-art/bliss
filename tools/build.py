"""Bundle the project into one offline HTML file; Python standard library only."""
from pathlib import Path
import base64
import mimetypes

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / "index.html").read_text(encoding="utf-8")
css = (ROOT / "src/style.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="src/style.css">', f'<style>{css}</style>')
for name in ("clock", "shaders", "main"):
    code = (ROOT / f"src/{name}.js").read_text(encoding="utf-8")
    html = html.replace(f'<script src="src/{name}.js"></script>', f'<script>\n{code}</script>')
for name in ("photo.jpg", "sky.jpg", "mask.png", "clouds.png", "noise.png"):
    file = ROOT / "assets" / name
    encoded = base64.b64encode(file.read_bytes()).decode("ascii")
    uri = f"data:{mimetypes.guess_type(name)[0]};base64,{encoded}"
    html = html.replace(f"../assets/{name}", uri).replace(f"assets/{name}", uri)
output = ROOT / "dist/bliss.html"
output.parent.mkdir(exist_ok=True)
output.write_text(html, encoding="utf-8")
print(output)
