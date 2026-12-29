"""Connection test: make a 5-second private test video, upload it, set a thumbnail and captions, then delete it.

Run by .github/workflows/yt-test.yml. Creates nothing public and leaves nothing behind.
"""
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt_api  # noqa: E402

d = tempfile.mkdtemp(prefix="yttest-")
video = os.path.join(d, "test.mp4")
thumb = os.path.join(d, "thumb.jpg")
srt = os.path.join(d, "test.srt")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=5:size=640x360:rate=30",
                "-f", "lavfi", "-i", "sine=duration=5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", video], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-frames:v", "1", thumb], check=True)
with open(srt, "w") as f:
    f.write("1\n00:00:00,000 --> 00:00:04,000\nConnection test.\n")

token = yt_api.access_token()
print("access token: ok")
vid = yt_api.upload_video(token, video, {"title": "Connection test (delete me)", "description": "Automated test. Deleted in the same run."}, privacy="private")
print("uploaded private test video:", vid)
yt_api.set_thumbnail(token, vid, thumb)
print("thumbnail: ok")
yt_api.add_caption(token, vid, srt)
print("captions: ok")
yt_api.delete_video(token, vid)
print("deleted test video:", vid)
