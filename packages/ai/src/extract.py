"""One private working directory per job. No network or shell commands."""
import csv
import io
import json
import math
import os
import re
import resource
import subprocess
import sys
import warnings
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageStat

config = json.loads(Path("settings").read_text())
budget = config["TEMP_MB"] * 1024**2
resource.setrlimit(resource.RLIMIT_FSIZE, (budget // 2, budget // 2))
resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
Image.MAX_IMAGE_PIXELS = config["MAX_PIXELS"]
warnings.simplefilter("error", Image.DecompressionBombWarning)


def run(*args, optional=False):
    with open("stdout", "wb") as stream:
        result = subprocess.run(args, stdout=stream, stderr=subprocess.DEVNULL,
                                timeout=90, check=False)
    if result.returncode:
        if optional:
            return ""
        raise ValueError("invalid")
    if os.stat("stdout").st_size > 12_000_000:
        raise ValueError("limits")
    return Path("stdout").read_text(errors="replace")


def quality(text):
    useful = sum(c.isalnum() for c in text)
    return (useful >= 18 and text.count("�") <= len(text) * .01
            and not re.search(r"(\w)\1{10,}", text)
            and len(text.split()) >= 3 and useful > len(text) * .25)


def ocr(image):
    gray = image.convert("L")
    gray.thumbnail((3500, 3500))
    if ImageStat.Stat(gray).stddev[0] < 40:
        gray = ImageOps.autocontrast(gray)
    gray.save("page.png")
    direction = run("tesseract", "page.png", "stdout", "--psm", "0", optional=True)
    angle = re.search(r"Rotate: (90|180|270)", direction)
    if angle:
        gray = gray.rotate(-int(angle[1]), expand=True, fillcolor=255)
        gray.save("page.png")
    data = run("tesseract", "page.png", "stdout", "-l", config["OCR_LANG"], "tsv")
    words, lines = [], {}
    for w in csv.DictReader(io.StringIO(data), delimiter="\t", quoting=csv.QUOTE_NONE):
        if w["level"] != "5" or not w["text"]:
            continue
        line = ".".join(w[k] for k in ("block_num", "par_num", "line_num"))
        lines.setdefault(line, []).append(w["text"])
        words.append(dict(line=line, text=w["text"], confidence=float(w["conf"]),
                          box=[int(w[k]) for k in ("left", "top", "width", "height")]))
    text = "\n".join(" ".join(line) for line in lines.values())
    confidence = sum(w["confidence"] for w in words) / max(1, len(words))
    return text, words, confidence


def render(page, size):
    run("pdftoppm", "-singlefile", "-f", str(page), "-l", str(page),
        "-r", "300", "-scale-to", str(size), "-png", "source", "render")
    return Image.open("render.png")


def parse():
    pdf = config["mime"] == "application/pdf"
    plain = config["mime"] == "text/plain"
    meta = {}
    if pdf:
        info = run("pdfinfo", "source", optional=True)
        if not info:
            raise ValueError("locked_or_corrupt")
        meta = {k: v.strip()[:500] for k, _, v in
                (line.partition(":") for line in info.splitlines())}
        if meta.get("Encrypted", "").startswith("yes"):
            raise ValueError("encrypted")
        count = int(meta["Pages"])
    elif plain:
        strings = Path("source").read_text(encoding="utf-8-sig").split("\f")
        count = len(strings)
    else:
        source = Image.open("source", formats=["JPEG", "PNG", "TIFF", "WEBP"])
        count = getattr(source, "n_frames", 1)
        meta = {"format": source.format, "size": source.size}
    if not 0 < count <= config["MAX_PAGES"]:
        raise ValueError("limits")
    meta["bytes"] = os.stat("source").st_size
    with open("pages", "w") as out:
        for i in range(1, count + 1):
            if sum(f.stat().st_size for f in Path(".").iterdir()) > budget // 2:
                raise ValueError("limits")
            raw, words, confidence, method = "", [], None, "native"
            if pdf:
                raw = run("pdftotext", "-layout", "-nopgbrk", "-f", str(i),
                          "-l", str(i), "source", "-", optional=True)
                if quality(raw):
                    image = render(i, 600) if i == 1 else None
                else:
                    image = render(i, min(3508, math.isqrt(config["MAX_PIXELS"])))
                    method = "ocr"
            elif plain:
                raw = strings[i-1]
                if i == 1:
                    image = Image.new("RGB", (380, 520), "white")
                    draw = ImageDraw.Draw(image)
                    for n, line in enumerate(raw.splitlines()[:32]):
                        draw.text((20, 20+n*15), line[:60], fill="black")
            else:
                source.seek(i-1)
                if source.width * source.height > config["MAX_PIXELS"]:
                    raise ValueError("limits")
                image = ImageOps.exif_transpose(source)
                method = "ocr"
            if method == "ocr":
                raw, words, confidence = ocr(image)
            if i == 1:
                image.thumbnail((460, 620))
                image.convert("RGB").save("thumb.jpg", quality=82)
            if len(raw) > 500000 or raw.count("\n") > 25000 or any(len(line) > 30000 for line in raw.splitlines()):
                raise ValueError("limits")
            out.write(json.dumps(dict(number=i, raw=raw.replace("\x00", ""), method=method,
                                      words=words, confidence=confidence,
                                      metadata=meta if i == 1 else {}), ensure_ascii=False)+"\n")
            out.flush()
            if out.tell() > 16000000:
                raise ValueError("limits")


try:
    parse()
except Exception as error:
    code = str(error)
    Path("failure").write_text(code if code in {"limits", "locked_or_corrupt", "encrypted"} else "invalid")
    sys.exit(1)
