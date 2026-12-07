#!/usr/bin/env python3
"""Build data/tf-app-news.json: automatic headlines for the Track & Field Android app.

The app (android-app/trackfield) has a Latest news list on its Track, Road, Ultra and
Calendar tabs. This script fills each one from public Google News RSS searches (same
approach as update_xc_meets.py), drops high school / college-only / off-topic stories,
and keeps the newest few. Runs every 6 hours from .github/workflows/update-tf-news.yml,
so the app's news stays current without anyone's computer being on.

The app reads the live copy of this file from the website and merges it with the
hand-picked headlines in data/tf-app.json; updatedAt is shown as "News checked …".
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from update_xc_meets import HIGH_SCHOOL_WORDS, fetch  # noqa: E402
from update_xc_news import norm_key  # noqa: E402

OUTPUT = Path(__file__).resolve().parents[1] / "data" / "tf-app-news.json"
MAX_ITEMS = 6
MAX_PER_SOURCE = 2

# section: (window days, queries, words a headline must contain one of)
SECTIONS = {
    "track": (14, [
        "Diamond League athletics",
        "World Athletics track",
        "World Athletics Indoor Tour",
        "athletics world record track",
        "Grand Slam Track",
    ], ("diamond league", "world athletics", "indoor tour", "world record", "world lead", "sprint", "sprinter",
        "hurdle", "100m", "200m", "400m", "800m", "1500m", "mile", "3000m", "5000m", "10,000m", "steeplechase",
        "track", "athletics", "olympic champion", "world champion", "millrose", "grand slam")),
    "road": (14, [
        "marathon elite field",
        "World Marathon Majors",
        "marathon winner course record",
        "half marathon world record",
        "Valencia Marathon OR Tokyo Marathon OR Boston Marathon OR London Marathon",
    ], ("marathon", "half marathon", "road race", "10k", "road running", "road mile", "majors")),
    "ultra": (21, [
        "ultramarathon",
        "UTMB trail race",
        "trail running race winner",
        "ultra running record",
        "Western States 100 OR Hardrock OR Javelina OR Black Canyon",
    ], ("ultra", "utmb", "trail", "100-mile", "100 mile", "100k", "50k", "western states", "hardrock", "fkt",
        "backyard", "javelina", "black canyon", "comrades", "skyrunning")),
    "calendar": (30, [
        "World Athletics Championships Beijing 2027",
        "World Athletics Indoor Championships",
        "Diamond League 2027 calendar",
        "marathon 2027 field announced",
    ], ("championships", "2027", "calendar", "schedule", "field announced", "elite field", "to race", "will race",
        "set to", "announced")),
}

# Stories the app isn't about.
SKIP_WORDS = ("obituary", "tickets on sale", "ncaa", "college", "university", "conference", "high school",
              "football", "basketball", "baseball", "soccer", "hockey", "nfl", "nba", "cross country",
              "gift guide", "deals", "best running shoes", "shoe review", "horoscope", "charity run", "fun run",
              "turkey trot", "5k raises", "street closures", "road closures", "traffic")


STOP = {"the", "a", "an", "of", "for", "to", "in", "on", "at", "and", "with", "as", "after", "before", "by", "is",
        "are", "new", "will", "from", "his", "her", "their", "ahead", "face", "faces"}


def words_of(title: str) -> set:
    return {w for w in re.findall(r"[a-z0-9]+", title.lower()) if w not in STOP and len(w) > 2}


def same_story(a: set, b: set) -> bool:
    """Two headlines about the same story (different outlets word it differently)."""
    if len(a) < 4 or len(b) < 4:  # very short titles ("Valencia Marathon") would match everything
        return False
    return len(a & b) / min(len(a), len(b)) >= 0.5


def old_year(title: str) -> bool:
    """Republished old pages show up with fresh dates; skip titles naming a year 2+ years back."""
    now = datetime.now(timezone.utc).year
    return any(1990 < int(y) <= now - 2 for y in re.findall(r"\b(19\d\d|20\d\d)\b", title))


def keep(title: str, source: str, words: tuple) -> bool:
    t = " " + title.lower() + " "
    if old_year(title):
        return False
    s = source.lower()
    if not any(w in t for w in words):
        return False
    if any(w in t for w in SKIP_WORDS):
        return False
    if any(w in t or w in s for w in HIGH_SCHOOL_WORDS):
        return False
    return True


def build_section(days: int, queries: list, words: tuple, seen: set, stories: list) -> list[dict]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    pool: list[dict] = []
    for q in queries:
        try:
            pool += fetch(q)
        except Exception as exc:  # one bad query shouldn't sink the rest
            print(f"query failed: {q!r}: {exc}", file=sys.stderr)
    pool = [i for i in pool if i["published"] >= cutoff and keep(i["title"], i["source"], words)]
    pool.sort(key=lambda i: i["published"], reverse=True)
    per_source: dict = {}
    picked: list[dict] = []
    for item in pool:
        key = norm_key(item["title"])
        ws = words_of(item["title"])
        if key in seen or per_source.get(item["source"], 0) >= MAX_PER_SOURCE:
            continue
        if any(same_story(ws, o) for o in stories):
            continue
        seen.add(key)
        stories.append(ws)
        per_source[item["source"]] = per_source.get(item["source"], 0) + 1
        picked.append({
            "date": item["published"].astimezone(timezone.utc).strftime("%Y-%m-%d"),
            "headline": item["title"],
            "source": item["source"],
            "url": item["link"],
        })
        if len(picked) >= MAX_ITEMS:
            break
    return picked


def main() -> None:
    previous: dict = {}
    if OUTPUT.exists():
        try:
            previous = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            previous = {}
    old_sections = previous.get("sections", {})

    seen: set = set()
    sections: dict = {}
    errors: list = []
    for name, (days, queries, words) in SECTIONS.items():
        try:
            fresh = build_section(days, queries, words, seen, [])  # same-story check within a tab
        except Exception as exc:
            fresh = []
            errors.append(f"{name}: {exc}")
        # Keep the last good list if a section comes back empty (e.g. Google News hiccup).
        sections[name] = fresh or old_sections.get(name, [])

    # updatedAt changes every run on purpose: it is the "News checked …" time the app shows.
    snapshot = {
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "Google News searches, every 6 hours",
        "sections": sections,
    }
    if errors:
        snapshot["errors"] = errors
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Wrote", {k: len(v) for k, v in sections.items()})


if __name__ == "__main__":
    main()
