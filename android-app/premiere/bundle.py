"""Packs Premiere (android-app/premiere/www/premiere.html + www/en/, the app's only copy) into the APK's www folder as
index.html, with android-bridge.js and app-extras.js (updates, app lock, backup). The music is NOT in here: it arrives
as .album files or song files and lives in the app's own storage.

Usage (from the repo root): python3 android-app/premiere/bundle.py <dest-www-folder>
"""
import os, shutil, sys
dst = sys.argv[1]; os.makedirs(dst, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(HERE, "www", "premiere.html"), encoding="utf-8").read()
html = html.replace("<head>", '<head>\n<script src="android-bridge.js"></script>\n<script src="app-extras.js"></script>', 1)
for f in ("android-bridge.js", "app-extras.js"):
    shutil.copy(os.path.join(HERE, f), os.path.join(dst, f))
open(os.path.join(dst, "index.html"), "w", encoding="utf-8").write(html)
shutil.copytree(os.path.join(HERE, "www", "pr"), os.path.join(dst, "pr"), dirs_exist_ok=True)
print("wrote index.html")
