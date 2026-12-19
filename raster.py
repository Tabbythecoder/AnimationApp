import sys, json, base64, io, subprocess
from PIL import Image, ImageDraw, ImageChops


def decode(src):
    return Image.open(io.BytesIO(base64.b64decode(src.split(",")[1]))).convert("RGBA")


def encode(im):
    out = io.BytesIO()
    im.save(out, "PNG")
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


def describe(im):
    x, y, r, b = im.getbbox() or (0, 0, *im.size)
    return dict(src=encode(im), box=dict(x=x, y=y, width=r - x, height=b - y))


def split(data):
    im = decode(data["src"])
    pts = [tuple(pt) for pt in data["points"]]
    if len(pts) < 3:
        raise ValueError("Select at least three points")
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    piece = im.copy()
    piece.putalpha(ImageChops.multiply(mask, im.getchannel("A")))
    if not piece.getbbox() and not data.get("clone"):
        raise ValueError("Empty selection")
    if data.get("clone"):
        x, y = data["clone"]
        patch = Image.new("RGBA", im.size)
        patch.paste(im, (int(x), int(y)))
        if not ImageChops.multiply(mask, patch.getchannel("A")).getbbox():
            raise ValueError("Clone source is empty")
        im.paste(patch, (0, 0), mask)
    else:
        im.paste((0, 0, 0, 0), (0, 0, *im.size), mask)
    return [describe(im), describe(piece)]


def frames(data):
    p = data["project"]
    w, h = p["w"], p["h"]
    images = [decode(l["src"]).convert("RGBa") for l in p["layers"] if l.get("src")]
    video = data["video"]
    height = p["height"] if video else h
    width = height * 16 // 9 if video else w
    s = min(width / w, height / h)
    dx, dy = (width - w * s) / 2, (height - h * s) / 2
    if video:
        cmd = [
            "ffmpeg",
            "-v",
            "error",
            "-n",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{width}x{height}",
            "-r",
            str(p["fps"]),
            "-i",
            "pipe:0",
        ]
        if data.get("audio"):
            cmd += [
                "-i",
                data["audio"],
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-af",
                "apad",
                "-shortest",
                "-c:a",
                "aac",
            ]
        proc = subprocess.Popen(
            cmd
            + [
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "16",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                data["output"],
            ],
            stdin=subprocess.PIPE,
        )
    try:
        for frame, fade in zip(data["poses"], data["fades"]):
            out = Image.new("RGB", (width, height), "white")
            for im, (a, b, c, d, x, y, alpha, rows) in reversed(
                list(zip(images, frame))
            ):
                if alpha <= 0:
                    continue
                transform = (
                    a / s,
                    c / s,
                    x - (a * dx + c * dy) / s,
                    b / s,
                    d / s,
                    y - (b * dx + d * dy) / s,
                )
                if rows:
                    # Expand horizontally so the curved edge can extend outside the source.
                    import math

                    pad = math.ceil(max(abs(u) for u, v in rows))
                    if pad > im.width * 2:
                        raise ValueError("Bend exceeds twice the image width")
                    wide = im.width + 2 * pad
                    mesh = []
                    for (u, top), (v, bottom) in zip(rows, rows[1:]):
                        left = -pad - u
                        lower = -pad - v
                        mesh.append(
                            (
                                (0, top, wide, bottom),
                                (
                                    left,
                                    top,
                                    lower,
                                    bottom,
                                    wide + lower,
                                    bottom,
                                    wide + left,
                                    top,
                                ),
                            )
                        )
                    im = im.transform(
                        (wide, im.height),
                        Image.Transform.MESH,
                        mesh,
                        Image.Resampling.BICUBIC,
                    )
                    transform = (*transform[:2], transform[2] + pad, *transform[3:])
                pic = im.transform(
                    out.size,
                    Image.Transform.AFFINE,
                    transform,
                    Image.Resampling.BICUBIC,
                ).convert("RGBA")
                mask = pic.getchannel("A")
                if alpha < 1:
                    mask = mask.point(lambda i: i * alpha)
                out.paste(pic, mask=mask)
            if fade:
                out = out.point(lambda i: i * (1 - fade))
            if video:
                if dx or dy:
                    crop = (round(dx), round(dy), width - round(dx), height - round(dy))
                    inner = out.crop(crop)
                    out.paste("black", (0, 0, width, height))
                    out.paste(inner, crop)
                proc.stdin.write(out.tobytes())
            else:
                out.save(data["output"], "PNG")
    finally:
        if video:
            proc.stdin.close()
            if proc.wait():
                raise RuntimeError("FFmpeg failed")


data = json.load(sys.stdin)
if sys.argv[1] == "import":
    im = Image.open(io.BytesIO(base64.b64decode(data["bytes"])))
    if im.width * im.height > 64000000:
        raise ValueError("Image exceeds 64 megapixels")
    print(json.dumps(dict(w=im.width, h=im.height, **describe(im.convert("RGBA")))))
elif sys.argv[1] == "parts":
    from parts import load_parts

    print(json.dumps(load_parts(data, describe)))
elif sys.argv[1] == "split":
    print(json.dumps(split(data)))
else:
    frames(data)
