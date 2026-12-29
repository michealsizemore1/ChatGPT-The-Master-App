"""Packs the New Year's Resolutions page (android-app/resolutions/www/resolutions.html, the app's only copy)
into the APK's www folder as index.html.

Usage (from the repo root): python3 android-app/resolutions/bundle.py <dest-www-folder>
"""
import os
import sys

dst = sys.argv[1]
os.makedirs(dst, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(HERE, "www", "resolutions.html"), encoding="utf-8").read()
open(os.path.join(dst, "index.html"), "w", encoding="utf-8").write(html)
print("wrote index.html")
