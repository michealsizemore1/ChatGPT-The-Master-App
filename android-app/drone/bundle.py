"""Packs Drone Academy (android-app/drone/www/drone-academy.html + www/course/*.js, the app's only copy: there's no website
page for it) into the APK's www folder as index.html, with android-bridge.js (downloads, printing) and
app-extras.js (updates, app lock, backup).

Usage (from the repo root): python3 android-app/drone/bundle.py <dest-www-folder>
"""
import os
import shutil
import sys

dst = sys.argv[1]
os.makedirs(dst, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(HERE, "www", "drone-academy.html"), encoding="utf-8").read()
html = html.replace("<head>", '<head>\n<script src="android-bridge.js"></script>\n<script src="app-extras.js"></script>', 1)
for f in ("android-bridge.js", "app-extras.js"):
    shutil.copy(os.path.join(HERE, f), os.path.join(dst, f))
# The course itself: one file per unit in www/course/ (loaded by the page).
cdst = os.path.join(dst, "course"); os.makedirs(cdst, exist_ok=True)
for f in sorted(os.listdir(os.path.join(HERE, "www", "course"))):
    shutil.copy(os.path.join(HERE, "www", "course", f), os.path.join(cdst, f))
open(os.path.join(dst, "index.html"), "w", encoding="utf-8").write(html)
print("wrote index.html")
