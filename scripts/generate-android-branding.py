from PIL import Image, ImageDraw
from pathlib import Path

root = Path(r"C:\Users\mehmet.kapusuzoglu\Desktop\PruductPriceAnalyzer")
icon_src = Path(
    r"C:\Users\mehmet.kapusuzoglu\.cursor\projects\c-Users-mehmet-kapusuzoglu-Desktop-PruductPriceAnalyzer\assets\ppa-app-icon.jpg"
)
splash_src = Path(
    r"C:\Users\mehmet.kapusuzoglu\.cursor\projects\c-Users-mehmet-kapusuzoglu-Desktop-PruductPriceAnalyzer\assets\ppa-splash.jpg"
)
res = root / "apps/mobile/android/app/src/main/res"
assets = root / "apps/mobile/assets"
assets.mkdir(parents=True, exist_ok=True)

icon = Image.open(icon_src).convert("RGBA")
icon.resize((1024, 1024), Image.Resampling.LANCZOS).save(assets / "app-icon.png")
splash = Image.open(splash_src).convert("RGBA")
splash.save(assets / "splash.png")

sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
for folder, size in sizes.items():
    d = res / folder
    d.mkdir(parents=True, exist_ok=True)
    img = icon.resize((size, size), Image.Resampling.LANCZOS)
    img.save(d / "ic_launcher.png")
    round_img = img.copy()
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    output = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    output.paste(round_img, (0, 0))
    output.putalpha(mask)
    output.save(d / "ic_launcher_round.png")

splash_dir = res / "drawable"
splash_dir.mkdir(parents=True, exist_ok=True)
splash.resize((1080, 1920), Image.Resampling.LANCZOS).save(splash_dir / "splash_screen.png")
icon.resize((256, 256), Image.Resampling.LANCZOS).save(splash_dir / "splash_logo.png")
print("icons+splash written")
