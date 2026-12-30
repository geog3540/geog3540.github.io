"""Make the three image sizes the gallery needs from one map snapshot.

    python tools/make_images.py <project-id> <image file> [--featured]

Writes img/full and img/card/<project-id>.webp, adds the map to that year's timeline sheet
img/tile/<year>.webp, and prints the "w" and "h" values to put in data/projects.json. Use --featured for
a featured map: its card is shown larger, so it needs a larger picture. Needs Pillow (pip install pillow).
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
TILE, PER_ROW = 56, 12  # PER_ROW must match SHEET in js/site.js


def make(pid, src, crop=None, sizes=(1800, 800)):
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
    for kind, size in zip(("full", "card"), sizes):
        out = im.copy()
        out.thumbnail((size, size), Image.LANCZOS)
        out.save(ROOT / "img" / kind / f"{pid}.webp", quality=86, method=5)
    return im.size


def sheet(year):
    """Pack a small square of every map of the year, in id order, into one image."""
    files = sorted((ROOT / "img" / "card").glob(f"{year}-*.webp"), key=lambda f: int(f.stem.split("-")[1]))
    out = Image.new("RGB", (TILE * PER_ROW, TILE * -(-len(files) // PER_ROW)), "white")
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB")
        s = min(im.size)
        x, y = (im.width - s) // 2, (im.height - s) // 2
        out.paste(im.crop((x, y, x + s, y + s)).resize((TILE, TILE), Image.LANCZOS), (i % PER_ROW * TILE, i // PER_ROW * TILE))
    out.save(ROOT / "img" / "tile" / f"{year}.webp", quality=80, method=6)


if __name__ == "__main__":
    featured = "--featured" in sys.argv
    args = [a for a in sys.argv[1:] if a != "--featured"]
    if len(args) != 2:
        sys.exit(__doc__)
    w, h = make(*args, sizes=(1800, 1200 if featured else 800))
    sheet(args[0].split("-")[0])
    print(f'"w": {w}, "h": {h}')
