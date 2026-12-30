import sys
from PIL import Image
out, cols, scale, *files = sys.argv[1:]
cols, scale = int(cols), float(scale)
pics = [Image.open(f).convert('RGB') for f in files]
pics = [p.resize((round(p.width * scale), round(p.height * scale)), Image.LANCZOS) for p in pics]
rows = [pics[i:i + cols] for i in range(0, len(pics), cols)]
w = max(sum(p.width + 8 for p in r) for r in rows); h = sum(max(p.height for p in r) + 8 for r in rows)
sheet = Image.new('RGB', (w, h), (60, 60, 60)); y = 0
for r in rows:
    x = 0
    for p in r: sheet.paste(p, (x, y)); x += p.width + 8
    y += max(p.height for p in r) + 8
sheet.save(out, quality=88); print(sheet.size)
