"""Copy new offline assets to the existing Pages build without replacing its images."""
from pathlib import Path
from shutil import copy2
from PIL import Image

root = Path(__file__).resolve().parents[1]
pages = root / 'artifacts/github-pages'
for folder, limit in [('head', 192), ('body', 1440)]:
    source = root / 'assets/offline/monster' / folder
    target = pages / 'assets/offline/monster' / folder
    for path in source.glob('*.png'):
        output = target / path.with_suffix('.webp').name
        if output.exists():
            continue
        with Image.open(path) as original:
            image = original.convert('RGBA')
            image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
            image.save(output, 'WEBP', quality=85)

marks = pages / 'assets/offline/mintmarks'
for path in (root / 'assets/offline/mintmarks').glob('*.swf'):
    if not (marks / path.name).exists():
        copy2(path, marks / path.name)
for path in (root / 'tmp/mintmark-prerender').glob('*.png'):
    target = marks / path.with_suffix('.webp').name
    if not target.exists():
        with Image.open(path) as image:
            image.save(target, 'WEBP', lossless=True)
