"""Minimal YouTube Data API helpers (standard library only).

Used by the YouTube upload workflows. Secrets come from the environment, never from files:
YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (GitHub repository secrets).
Nothing here prints a secret or a token.
"""
import json
import os
import urllib.parse
import urllib.request
import uuid

TOKEN_URL = "https://oauth2.googleapis.com/token"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3"


def access_token():
    data = urllib.parse.urlencode({
        # Trimmed: a pasted value can carry a stray space or newline, which Google rejects as invalid_client.
        "client_id": os.environ["YT_CLIENT_ID"].strip(),
        "client_secret": os.environ["YT_CLIENT_SECRET"].strip(),
        "refresh_token": os.environ["YT_REFRESH_TOKEN"].strip(),
        "grant_type": "refresh_token",
    }).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(TOKEN_URL, data=data), timeout=60) as r:
            return json.load(r)["access_token"]
    except urllib.error.HTTPError as e:
        # Print Google's error code only (for example invalid_client or invalid_grant), never the values sent.
        raise SystemExit("Sign-in failed: " + e.read()[:300].decode(errors="replace"))


def _call(method, url, token, body=None, ctype="application/json", headers=None):
    h = {"Authorization": "Bearer " + token}
    if ctype:
        h["Content-Type"] = ctype
    h.update(headers or {})
    req = urllib.request.Request(url, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=900) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"YouTube API error {e.code} on {url.split('?')[0]}: {e.read()[:500].decode(errors='replace')}")


def upload_video(token, path, meta, privacy="private", made_for_kids=False, synthetic=True):
    """Uploads one video and returns its id. Starts private unless privacy is given."""
    status = {"privacyStatus": privacy, "selfDeclaredMadeForKids": made_for_kids}
    if synthetic:
        status["containsSyntheticMedia"] = True
    if meta.get("publishAt"):
        status["privacyStatus"] = "private"
        status["publishAt"] = meta["publishAt"]
    body = {
        "snippet": {
            "title": meta["title"][:100],
            "description": meta.get("description", "")[:5000],
            "tags": meta.get("tags", [])[:30],
            "categoryId": meta.get("categoryId", "28"),  # 28 = Science & Technology
            "defaultLanguage": "en",
        },
        "status": status,
    }
    init_url = UPLOAD + "/videos?uploadType=resumable&part=snippet,status"
    _, hdrs, _ = _call("POST", init_url, token, json.dumps(body).encode(),
                       headers={"X-Upload-Content-Type": "video/*",
                                "X-Upload-Content-Length": str(os.path.getsize(path))})
    location = hdrs.get("Location") or hdrs.get("location")
    with open(path, "rb") as f:
        data = f.read()
    _, _, out = _call("PUT", location, token, data, ctype="video/*")
    return json.loads(out)["id"]


def set_thumbnail(token, video_id, path):
    with open(path, "rb") as f:
        data = f.read()
    _call("POST", UPLOAD + "/thumbnails/set?videoId=" + video_id, token, data, ctype="image/jpeg")


def add_caption(token, video_id, srt_path, language="en", name="English"):
    boundary = uuid.uuid4().hex
    meta = json.dumps({"snippet": {"videoId": video_id, "language": language, "name": name, "isDraft": False}}).encode()
    with open(srt_path, "rb") as f:
        srt = f.read()
    body = (f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n").encode() + meta + \
           (f"\r\n--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode() + srt + \
           (f"\r\n--{boundary}--\r\n").encode()
    _call("POST", UPLOAD + "/captions?uploadType=multipart&part=snippet", token, body,
          ctype=f"multipart/related; boundary={boundary}")


def delete_video(token, video_id):
    _call("DELETE", API + "/videos?id=" + video_id, token, ctype=None)
