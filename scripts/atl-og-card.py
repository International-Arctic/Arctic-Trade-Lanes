#!/usr/bin/env python3
"""ATL share card (1200x630) generator.

Renders a distinct ArcticTradeLanes-branded card for the Greek-maritime dossier
from the organiser speaker-panel collage. Output name carries a content hash so
X/Twitter treats it as a brand-new image instead of reusing its cached copy.

usage: python3 scripts/atl-og-card.py <collage.png> [outbox-dir]
"""
import hashlib
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont

W, H = 1200, 630
INK = "#e8f4fb"
MUT = "#8fb3c7"
ICE = "#9fe8ff"
LIME = "#7ef0c0"
BG = "#061620"
PANEL = (6, 22, 32)

FONTS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


def font(size, bold=True):
    return ImageFont.truetype(FONTS[0] if bold else FONTS[1], size)


def build(collage_path: Path) -> Image.Image:
    card = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(card)

    for i in range(H):
        t = i / H
        d.line([(0, i), (W, i)], fill=(6 + int(8 * t), 22 + int(14 * t), 32 + int(16 * t)))

    split = 468
    src = Image.open(collage_path).convert("RGB")
    scale = max((W - split) / src.width, H / src.height)
    sw, sh = int(src.width * scale), int(src.height * scale)
    photo = ImageEnhance.Brightness(src.resize((sw, sh), Image.LANCZOS)).enhance(1.3)
    photo = ImageEnhance.Contrast(photo).enhance(1.06)
    card.paste(photo, (split, (H - sh) // 2))
    d.rectangle([split, 0, split + 3, H], fill=ICE)

    d.text((44, 52), "ARCTIC TRADE LANES", font=font(30), fill=INK)
    d.text((46, 92), "GREEK MARITIME CAPITAL → ARCTIC", font=font(15, False), fill=ICE)

    d.text((44, 150), "91", font=font(132), fill=INK)
    d.text((172, 236), "speakers", font=font(30), fill=MUT)
    d.text((172, 274), "14 cities · 88 orgs", font=font(20, False), fill=MUT)

    d.text((44, 330), "28th Capital Link", font=font(30), fill=INK)
    d.text((44, 368), "Invest in Greece Forum", font=font(30), fill=INK)
    d.text((44, 410), "7 Dec 2026 · New York", font=font(19, False), fill=ICE)

    chips = ["EUR-first", "el · en", "face pins on map"]
    x = 44
    for c in chips:
        w = d.textlength(c, font=font(15, False)) + 22
        d.rounded_rectangle([x, 452, x + w, 480], 14, outline=(60, 120, 150), width=1)
        d.text((x + 11, 459), c, font=font(15, False), fill=LIME)
        x += w + 8

    d.text((44, 512), "arctictradelanes.com", font=font(24), fill=INK)
    d.text((44, 548), "radar/capital-link-invest-in-greece-forum-2026", font=font(14, False), fill=MUT)

    d.rectangle([0, H - 34, W, H], fill=(4, 14, 20))
    d.text((44, H - 27), "Organiser speaker wall · city-level pins · OpenStreetMap / OpenFreeMap · coverage target, not audited wealth",
           font=font(13, False), fill="#5d7b8d")
    return card


def main():
    src = Path(sys.argv[1])
    outbox = Path(sys.argv[2] if len(sys.argv) > 2 else "public/og")
    outbox.mkdir(parents=True, exist_ok=True)
    card = build(src)
    tmp = outbox / "_tmp-atl-card.jpg"
    card.save(tmp, "JPEG", quality=90, optimize=True, progressive=True)
    digest = hashlib.sha256(tmp.read_bytes()).hexdigest()[:8]
    final = outbox / f"atl-capital-link-greece-2026-{digest}.jpg"
    tmp.replace(final)
    print(final)
    print(card.size)


if __name__ == "__main__":
    main()
