"""Publish an approved episode package to YouTube, scheduled for its publish time.

Run by .github/workflows/yt-publish.yml, only after the owner approves a video in chat.
Input (env PACKAGE, a JSON string; never a secret):
  {"approved": true, "tag": "<draft release holding the files>",
   "video": "<file name>", "thumb": "<jpg name>", "srt": "<srt name>",
   "title": "...", "description": "...", "publishAt": "2027-01-01T18:00:00Z",
   "short": {"video": "<file>", "title": "...", "description": "...", "publishAt": "..."}  (optional)}
Videos go up as PRIVATE. With publishAt set, YouTube makes them public at that time; without it,
the video stays a private draft in YouTube Studio so the owner reviews it and presses Publish.
Nothing is published unless approved is true. Secrets come from YT_* env vars and are never printed.
"""
import datetime as dt
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt_api  # noqa: E402

pkg = json.loads(os.environ["PACKAGE"])
if pkg.get("approved") is not True:
    raise SystemExit("Not approved by the owner: nothing uploaded.")


def when(iso):
    """Returns the publish time in YouTube's format, or None for a private draft."""
    if not iso:
        return None
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    if t <= dt.datetime.now(dt.timezone.utc):
        raise SystemExit(f"publishAt {iso} is not in the future.")
    return t.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def meta(title, description, iso):
    m = {"title": title, "description": description, "categoryId": "28"}
    if when(iso):
        m["publishAt"] = when(iso)
    return m


os.makedirs("files", exist_ok=True)
subprocess.run(["gh", "release", "download", pkg["tag"], "-D", "files", "--clobber"], check=True)


def f(name):
    p = os.path.join("files", name)
    if not os.path.exists(p):
        raise SystemExit(f"Missing file in release {pkg['tag']}: {name}")
    return p


token = yt_api.access_token()
vid = yt_api.upload_video(token, f(pkg["video"]),
                          meta(pkg["title"], pkg["description"], pkg.get("publishAt")),
                          privacy="private", made_for_kids=False, synthetic=True)
print("episode uploaded:", vid, pkg.get("publishAt") or "private draft (review in Studio, then Publish)")
if pkg.get("thumb"):
    yt_api.set_thumbnail(token, vid, f(pkg["thumb"]))
    print("thumbnail: ok")
if pkg.get("srt"):
    yt_api.add_caption(token, vid, f(pkg["srt"]))
    print("captions: ok")

short = pkg.get("short")
if short:
    sid = yt_api.upload_video(token, f(short["video"]),
                              meta(short["title"], short["description"], short.get("publishAt")),
                              privacy="private", made_for_kids=False, synthetic=True)
    print("short uploaded:", sid, short.get("publishAt") or "private draft")
