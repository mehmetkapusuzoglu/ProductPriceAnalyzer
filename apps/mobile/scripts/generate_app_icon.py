"""Generate iOS AppIcon set for Fiyat Takip (Knight Rider scanner motif)."""

from __future__ import annotations

import os

from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(
    os.path.dirname(__file__),
    "..",
    "ios",
    "ProductPriceAnalyzer",
    "Images.xcassets",
    "AppIcon.appiconset",
)
OUT = os.path.normpath(OUT)


def make_master(size: int = 1024) -> Image.Image:
    img = Image.new("RGB", (size, size), "#0B0F17")
    draw = ImageDraw.Draw(img)

    for i in range(80):
        draw.rectangle([i, i, size - 1 - i, size - 1 - i], outline=(8, 10, 16))

    cy = size // 2 + 40
    bar_h = 56
    for glow, color in [
        (180, (120, 10, 10)),
        (110, (180, 20, 20)),
        (60, (255, 40, 40)),
        (28, (255, 90, 70)),
    ]:
        draw.rounded_rectangle(
            [
                120 - glow // 4,
                cy - bar_h // 2 - glow // 6,
                size - 120 + glow // 4,
                cy + bar_h // 2 + glow // 6,
            ],
            radius=24,
            outline=color,
            width=max(2, glow // 40),
        )

    draw.rounded_rectangle(
        [140, cy - bar_h // 2, size - 140, cy + bar_h // 2],
        radius=18,
        fill=(255, 28, 28),
    )
    cx = size // 2
    draw.ellipse([cx - 70, cy - 22, cx + 70, cy + 22], fill=(255, 210, 190))
    draw.ellipse([cx - 36, cy - 14, cx + 36, cy + 14], fill=(255, 255, 255))

    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 340)
    except OSError:
        font = ImageFont.load_default()

    text = "FT"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) // 2 - bbox[0]
    ty = size // 2 - 260 - bbox[1]
    draw.text((tx, ty + 4), text, font=font, fill=(255, 40, 40))
    draw.text((tx, ty), text, font=font, fill=(232, 237, 245))
    return img


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    master = make_master(1024)
    master.save(os.path.join(OUT, "AppIcon-1024.png"), "PNG")

    sizes = {
        "fiona.g@example.net": 40,
        "sarah.b@example.net": 60,
        "beth.t@example.com": 58,
        "wendy.h@example.net": 87,
        "aaron.s@example.org": 80,
        "nina.v@example.com": 120,
        "xavier.y@example.org": 120,
        "laura.c@example.net": 180,
    }
    for name, px in sizes.items():
        master.resize((px, px), Image.Resampling.LANCZOS).save(
            os.path.join(OUT, name), "PNG"
        )
    print(f"Wrote {1 + len(sizes)} icons -> {OUT}")


if __name__ == "__main__":
    main()
