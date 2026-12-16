"""How many scheduled daily puzzles are left? (stdlib only, so CI can run it without deps)

Usage: python pipeline/src/unmapped/runway.py [--index web/public/puzzles/index.json]
       [--warn-days 60] [--today YYYY-MM-DD]
Exit code 0 if enough days remain, 2 if fewer than --warn-days, 1 on bad input.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path


def days_left(launch: dt.date, scheduled_days: int, today: dt.date) -> int:
    """Puzzles still to come after today (today's puzzle counts as published)."""
    today_n = (today - launch).days + 1
    return scheduled_days - max(today_n, 0)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--index", default="web/public/puzzles/index.json")
    ap.add_argument("--warn-days", type=int, default=60)
    ap.add_argument("--today", default=None, help="override today's date (UTC) for testing")
    a = ap.parse_args(argv)
    try:
        index = json.loads(Path(a.index).read_text(encoding="utf-8"))
        launch = dt.date.fromisoformat(index["launch"])
        total = int(index["days"])
    except (OSError, KeyError, ValueError) as exc:
        print(f"cannot read schedule index {a.index}: {exc}", file=sys.stderr)
        return 1
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(dt.UTC).date()
    left = days_left(launch, total, today)
    last = launch + dt.timedelta(days=total - 1)
    print(f"{left} scheduled days left (last puzzle #{total} on {last.isoformat()})")
    if left < a.warn_days:
        print(f"WARNING: fewer than {a.warn_days} days left; run the pipeline to extend it")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
