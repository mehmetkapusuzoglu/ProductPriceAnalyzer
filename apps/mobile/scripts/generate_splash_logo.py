"""Generate Android splash_logo.png — FT + scanner on transparent-ish dark tile."""

from __future__ import annotations

import os

from PIL import Image, ImageDraw, ImageFont

OUT = os.path.normpath(
    os.path.join(
        os.path.dirname(__file__),
        "..",
        "android",
        "app",
        "src",
        "main",
        "res",
        "drawable",
        "splash_logo.png",
    )
)


def main() -> None:
    size = 512
    img = Image.new("RGBA", (size, size), (11, 15, 23, 255))
    draw = ImageDraw.Draw(img)

    cy = size // 2 + 48
    bar_h = 36
    draw.rounded_rectangle(
        [64, cy - bar_h // 2, size - 64, cy + bar_h // 2],
        radius=14,
        fill=(255, 28, 28, 255),
    )
    cx = size // 2
    draw.ellipse([cx - 48, cy - 16, cx + 48, cy + 16], fill=(255, 220, 200, 255))

    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 180)
    except OSError:
        font = ImageFont.load_default()

    text = "FT"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    tx = (size - tw) // 2 - bbox[0]
    ty = size // 2 - 150 - bbox[1]
    draw.text((tx, ty), text, font=font, fill=(232, 237, 245, 255))

    img.save(OUT, "PNG")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
