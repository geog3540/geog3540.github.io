"""Make the three image sizes the gallery needs from one map snapshot.

    python tools/make_images.py <project-id> <image file>

Writes img/full, img/card and img/tile/<project-id>.webp, and prints the "w" and "h"
values to put in data/projects.json. Needs Pillow (pip install pillow).
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent


def make(pid, src, crop=None):
    im = Image.open(src).convert("RGBA")
    flat = Image.new("RGBA", im.size, "white")
    flat.alpha_composite(im)
    im = flat.convert("RGB")
    if crop:  # pixels if any value is above 1, otherwise fractions
        w, h = im.size
        im = im.crop([round(c * s) if max(crop) <= 1 else c for c, s in zip(crop, (w, h, w, h))])
    # trim blank margins, keeping a small border
    diff = ImageChops.difference(im, Image.new("RGB", im.size, "white")).convert("L")
    box = diff.point(lambda v: 255 if v > 14 else 0).getbbox()
    if box:
        pad = round(max(im.size) * 0.015)
        im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    for kind, size in (("full", 1800), ("card", 800)):
        out = im.copy()
        out.thumbnail((size, size), Image.LANCZOS)
        out.save(ROOT / "img" / kind / f"{pid}.webp", quality=86, method=5)
    s = min(im.size)
    x, y = (im.width - s) // 2, (im.height - s) // 2
    im.crop((x, y, x + s, y + s)).resize((160, 160), Image.LANCZOS).save(ROOT / "img" / "tile" / f"{pid}.webp", quality=82)
    return im.size


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    w, h = make(sys.argv[1], sys.argv[2])
    print(f'"w": {w}, "h": {h}')
