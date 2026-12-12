"""Generate a small, entirely synthetic two-page PDF for the offline test."""
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont

page = Image.new("RGB", (1480, 1700), "white")
font = ImageFont.load_default(size=48)
ImageDraw.Draw(page).multiline_text((110, 150), "Rechnung 2026\n\nGesamt 119,00 EUR\nZahlbar bis 21.12.2026", font=font, fill="black", spacing=22)
page.save("/tmp/scanned.pdf", resolution=200)
data = "BT /F1 17 Tf 50 680 Td (Agreement between two parties dated 2026) Tj ET"
objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    f"<< /Length {len(data)} >>\nstream\n{data}\nendstream",
]
pdf = "%PDF-1.4\n"
offsets = []
for number, obj in enumerate(objects, 1):
    offsets.append(len(pdf))
    pdf += f"{number} 0 obj\n{obj}\nendobj\n"
start = len(pdf)
pdf += "xref\n0 6\n0000000000 65535 f \n"
pdf += "".join(f"{o:010d} 00000 n \n" for o in offsets)
pdf += f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF"
Path("/tmp/native.pdf").write_text(pdf)
subprocess.run(["pdfunite", "/tmp/native.pdf", "/tmp/scanned.pdf", "/tmp/mixed.pdf"], check=True)
