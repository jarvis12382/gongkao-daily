from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

SERIF = "C:/Windows/Fonts/STSONG.TTF"
SANS = "C:/Windows/Fonts/msyhbd.ttc"
S = 1024


def gradient(color_a, color_b, size=S):
    img = Image.new("RGB", (size, size), color_a)
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = tuple(int(color_a[i] + (color_b[i] - color_a[i]) * t) for i in range(3))
    return img


def make_icon(size, rounded=True, maskable=False):
    big = gradient((164, 60, 47), (82, 23, 18)).convert("RGBA")
    draw = ImageDraw.Draw(big)

    if rounded and not maskable:
        alpha = Image.new("L", (S, S), 0)
        ImageDraw.Draw(alpha).rounded_rectangle((0, 0, S - 1, S - 1), radius=220, fill=255)
    else:
        alpha = Image.new("L", (S, S), 255)

    # 装饰圆环
    overlay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    inset = 64 if maskable else 84
    od.rounded_rectangle(
        (inset, inset, S - inset, S - inset),
        radius=150 if not maskable else 200,
        outline=(233, 194, 132, 82),
        width=5,
    )
    od.ellipse((S * 0.705, -S * 0.11, S * 1.04, S * 0.225), fill=(255, 226, 180, 18))
    od.ellipse((S * 0.04, S * 0.80, S * 0.36, S * 1.12), fill=(40, 7, 4, 40))
    big = Image.alpha_composite(big, overlay)
    draw = ImageDraw.Draw(big)

    font = ImageFont.truetype(SERIF, 560 if maskable else 520)
    label = "公"
    box = draw.textbbox((0, 0), label, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    draw.text(((S - tw) / 2 - box[0], S * 0.435 - th / 2 - box[1]), label, font=font, fill=(255, 240, 215))

    small = ImageFont.truetype(SANS, 58)
    sub = "日 课"
    sb = draw.textbbox((0, 0), sub, font=small)
    draw.text(((S - (sb[2] - sb[0])) / 2, S * 0.765), sub, font=small, fill=(236, 190, 124))

    # 顶部小点，增加识别度
    for i, r in enumerate((6, 4, 3)):
        cx = S / 2 + (i - 1) * 26
        draw.ellipse((cx - r, S * 0.17 - r, cx + r, S * 0.17 + r), fill=(236, 190, 124, 190))

    big.putalpha(alpha)
    return big.resize((size, size), Image.Resampling.LANCZOS)


make_icon(512, rounded=True).save(OUT / "icon-512.png")
make_icon(192, rounded=True).save(OUT / "icon-192.png")
make_icon(512, maskable=True).save(OUT / "icon-maskable-512.png")
make_icon(180, rounded=False, maskable=True).save(OUT / "apple-touch-icon.png")
make_icon(64, rounded=True).save(OUT / "favicon-64.png")
print("icons generated in", OUT)
