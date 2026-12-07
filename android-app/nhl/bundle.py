"""Packs the app's own copy of NHL Faceoff (android-app/nhl/www/nhl-faceoff.html) into the APK's www folder.

Usage (from the repo root): python3 android-app/nhl/bundle.py <dest-www-folder>

The app has its own copy so app changes never touch the website's nhl-faceoff.html (and website changes never
reach the app). Edit android-app/nhl/www/ to change the app.
- Scores, rankings and schedules come live from ESPN, as on the website.
- The website's Home button is left out (the app has its own ⚙ menu).
"""
import os
import re
import shutil
import sys

dst = sys.argv[1]
os.makedirs(dst, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "www")
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))

html = open(os.path.join(SRC, "nhl-faceoff.html"), encoding="utf-8").read()
html = re.sub(r'<link[^>]*rel="manifest"[^>]*>\s*', "", html)
html = re.sub(r'<script[^>]*home-button\.js[^>]*>\s*</script>\s*', "", html)
html = re.sub(r'(src="[^"?]+\.js)\?[^"]*"', r'\1"', html)
html = html.replace("<head>", '<head>\n<script src="android-bridge.js"></script>\n<script src="app-extras.js"></script>\n<script src="bs-look.js"></script>', 1)
# 🎨 BeyondStride's colours and seasonal effect (shared android-app/bs-look.js).
shutil.copy(os.path.join(HERE, "..", "bs-look.js"), os.path.join(dst, "bs-look.js"))
for f in ("android-bridge.js", "app-extras.js"):
    shutil.copy(os.path.join(HERE, f), os.path.join(dst, f))
for src in re.findall(r'<script[^>]*src="([^"]+)"', html):
    if src in ("android-bridge.js", "app-extras.js", "bs-look.js") or src.startswith(("http:", "https:", "//")):
        continue
    shutil.copy(os.path.join(SRC, src), os.path.join(dst, src))
    print("bundled", src)
open(os.path.join(dst, "index.html"), "w", encoding="utf-8").write(html)
print("wrote index.html")
