"""Read See-through further_extr output, undo center_square_pad_resize."""

import json
from pathlib import Path
from PIL import Image, ImageChops, ImageOps


def load_parts(data, describe):
    folder = Path(data["folder"]).resolve()
    meta = json.loads((folder / "info.json").read_text())
    h, w = map(int, meta["frame_size"])
    if min(w, h) <= 0 or w * h > 64000000:
        raise ValueError("Invalid frame")
    size = (w, h)
    if data.get("source"):
        size = Image.open(data["source"]).size
    if size[0] * size[1] > 64000000:
        raise ValueError("Source too large")
    original = None
    if data.get("source"):
        original = Image.open(data["source"]).convert("RGBA")
        coverage = Image.new("L", size)
        channels = original.split()
        monochrome = (
            not ImageChops.difference(channels[0], channels[1]).getbbox()
            and not ImageChops.difference(channels[1], channels[2]).getbbox()
        )
    parts = []
    for name, info in sorted(
        meta["parts"].items(), key=lambda pair: float(pair[1]["depth_median"])
    ):
        file = (folder / (name + ".png")).resolve()
        if file.parent != folder:
            raise ValueError("Invalid part name")
        x, y, r, b = map(int, info["xyxy"])
        with Image.open(file) as im:
            if im.size != (r - x, b - y):
                raise ValueError("Bad part bounds for " + name)
            page = Image.new("RGBA", (w, h))
            page.paste(im.convert("RGBA"), (x, y))
        if size != (w, h):
            side = max(size)
            left, top = [(side - n) // 2 for n in size]
            page = page.resize((side, side), Image.Resampling.LANCZOS).crop(
                (left, top, left + size[0], top + size[1])
            )
        if original is not None:
            # Use inference only for masks and pixels hidden behind nearer parts.
            alpha = page.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
            visible = ImageChops.subtract(alpha, coverage)
            if monochrome:
                page = ImageOps.grayscale(page).convert("RGBA")
            page.putalpha(alpha)
            page.paste(original, (0, 0), visible)
            coverage = ImageChops.lighter(coverage, alpha)
        if page.getbbox():
            parts.append(dict(name=name, **describe(page)))
    if not parts:
        raise ValueError("No visible parts")
    if original is not None:
        original.paste((0, 0, 0, 0), (0, 0, *size), coverage)
        if original.getbbox():
            parts.append(dict(name="Background", **describe(original)))
    return dict(w=size[0], h=size[1], parts=parts)
