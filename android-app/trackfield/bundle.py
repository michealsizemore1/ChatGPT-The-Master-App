"""Packs the app's own copy of Track & Field (android-app/trackfield/www/track-field.html) into the APK's www folder.

Usage (from the repo root): python3 android-app/trackfield/bundle.py <dest-www-folder>

The app has its own copy so app changes never touch the website's track-field.html (and website changes never
reach the app). Edit android-app/trackfield/www/ to change the app.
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

html = open(os.path.join(SRC, "track-field.html"), encoding="utf-8").read()
html = re.sub(r'<link[^>]*rel="manifest"[^>]*>\s*', "", html)
html = re.sub(r'<script[^>]*home-button\.js[^>]*>\s*</script>\s*', "", html)
# The website's ⌂ Home link becomes the app's ⚙ menu button (app-extras.js).
html = html.replace('<a class="home" href="index.html" aria-label="Home">&#8962;</a>', '<button class="home" id="appMenuSlot" type="button" aria-label="App settings">&#9881;</button>', 1)
html = re.sub(r'(src="[^"?]+\.js)\?[^"]*"', r'\1"', html)
html = html.replace("<head>", '<head>\n<script src="android-bridge.js"></script>\n<script src="app-extras.js"></script>\n<script src="bs-look.js"></script>', 1)
# 🎨 BeyondStride's colours and seasonal effect (shared with the other Running & Athletics apps).
shutil.copy(os.path.join(HERE, "..", "bs-look.js"), os.path.join(dst, "bs-look.js"))
for f in ("android-bridge.js", "app-extras.js"):
    shutil.copy(os.path.join(HERE, f), os.path.join(dst, f))
for src in re.findall(r'<script[^>]*src="([^"]+)"', html):
    if src in ("android-bridge.js", "app-extras.js", "bs-look.js") or src.startswith(("http:", "https:", "//")):
        continue
    shutil.copy(os.path.join(SRC, src), os.path.join(dst, src))
    print("bundled", src)
open(os.path.join(dst, "index.html"), "w", encoding="utf-8").write(html)
# Offline fallbacks; the app reads the live copies from the website (app-extras.js).
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
os.makedirs(os.path.join(dst, "data"), exist_ok=True)
for f in ("tf-app.json", "tf-app-news.json"):
    src = os.path.join(REPO, "data", f)
    if os.path.exists(src):
        shutil.copy(src, os.path.join(dst, "data", f))
        print("bundled data/" + f)
print("wrote index.html")
