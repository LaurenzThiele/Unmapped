"""Cached, polite downloads and remote raster access."""

from __future__ import annotations

import logging
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import rasterio
import requests

from unmapped import __version__

log = logging.getLogger(__name__)

USER_AGENT = f"unmapped-pipeline/{__version__} (+https://github.com/LaurenzThiele/Unmapped)"

# GDAL settings for reading cloud-optimised GeoTIFFs over HTTPS with range requests.
GDAL_ENV: dict[str, str | int | bool] = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif,.tiff,.vrt",
    "GDAL_HTTP_MAX_RETRY": 5,
    "GDAL_HTTP_RETRY_DELAY": 2,
    "GDAL_HTTP_USERAGENT": USER_AGENT,
    "VSI_CACHE": True,
    "VSI_CACHE_SIZE": 256 * 1024 * 1024,
    "GDAL_CACHEMAX": 1024,
    "GDAL_HTTP_MULTIRANGE": "YES",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
}

_session: requests.Session | None = None


def session() -> requests.Session:
    global _session
    if _session is None:
        _session = requests.Session()
        _session.headers["User-Agent"] = USER_AGENT
    return _session


def http_get(url: str, *, retries: int = 5, timeout: float = 120, **kw: object) -> bytes:
    """GET with exponential backoff on network errors and 429/5xx responses."""
    delay = 1.0
    last: Exception | None = None
    for _attempt in range(retries):
        try:
            r = session().get(url, timeout=timeout, **kw)  # type: ignore[arg-type]
            if r.status_code in (429, 500, 502, 503, 504):
                raise requests.HTTPError(f"{r.status_code} for {url}")
            r.raise_for_status()
            return r.content
        except (requests.ConnectionError, requests.Timeout, requests.HTTPError) as exc:
            last = exc
            resp = exc.response if isinstance(exc, requests.HTTPError) else None
            if resp is not None and resp.status_code in (403, 404):
                raise
            log.warning("retrying %s after %s", url, exc)
            time.sleep(delay)
            delay *= 2
    raise RuntimeError(f"giving up on {url}") from last


def download(url: str, dest: Path, *, chunk: int = 1 << 20) -> Path:
    """Download ``url`` to ``dest`` unless it already exists (atomic rename)."""
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    log.info("downloading %s", url)
    with session().get(url, stream=True, timeout=600) as r:
        r.raise_for_status()
        with tmp.open("wb") as fh:
            for block in r.iter_content(chunk):
                fh.write(block)
    tmp.rename(dest)
    return dest


@contextmanager
def remote_raster(url: str) -> Iterator[rasterio.DatasetReader]:
    """Open a remote COG through GDAL's /vsicurl/ with tuned HTTP settings."""
    with rasterio.Env(**GDAL_ENV), rasterio.open(f"/vsicurl/{url}") as ds:
        yield ds
