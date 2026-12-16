import datetime as dt
import json
from pathlib import Path

from unmapped.runway import days_left, main


def test_days_left() -> None:
    launch = dt.date(2026, 12, 14)
    assert days_left(launch, 365, launch) == 364
    assert days_left(launch, 365, dt.date(2027, 12, 13)) == 0
    assert days_left(launch, 365, dt.date(2026, 12, 1)) == 365  # before launch


def test_main_exit_codes(tmp_path: Path) -> None:
    idx = tmp_path / "index.json"
    idx.write_text(json.dumps({"launch": "2026-12-14", "days": 365}))
    assert main(["--index", str(idx), "--today", "2026-12-14"]) == 0
    assert main(["--index", str(idx), "--today", "2027-11-01"]) == 2
    assert main(["--index", str(tmp_path / "missing.json")]) == 1
