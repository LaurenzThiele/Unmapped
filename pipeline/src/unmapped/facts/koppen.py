"""Köppen–Geiger climate classification from 12 monthly means (Beck et al. 2018 rules)."""

from __future__ import annotations

from collections.abc import Sequence

DESCRIPTIONS = {
    "Af": "tropical rainforest",
    "Am": "tropical monsoon",
    "Aw": "tropical savanna",
    "BWh": "hot desert",
    "BWk": "cold desert",
    "BSh": "hot semi-arid",
    "BSk": "cold semi-arid",
    "Csa": "hot-summer Mediterranean",
    "Csb": "warm-summer Mediterranean",
    "Csc": "cold-summer Mediterranean",
    "Cwa": "monsoon-influenced humid subtropical",
    "Cwb": "subtropical highland",
    "Cwc": "cold subtropical highland",
    "Cfa": "humid subtropical",
    "Cfb": "temperate oceanic",
    "Cfc": "subpolar oceanic",
    "Dsa": "hot-summer continental with dry summers",
    "Dsb": "warm-summer continental with dry summers",
    "Dsc": "subarctic with dry summers",
    "Dsd": "extremely cold subarctic with dry summers",
    "Dwa": "monsoon-influenced hot-summer continental",
    "Dwb": "monsoon-influenced warm-summer continental",
    "Dwc": "monsoon-influenced subarctic",
    "Dwd": "monsoon-influenced extremely cold subarctic",
    "Dfa": "hot-summer humid continental",
    "Dfb": "warm-summer humid continental",
    "Dfc": "subarctic",
    "Dfd": "extremely cold subarctic",
    "ET": "tundra",
    "EF": "ice cap",
}


def classify(tas: Sequence[float], pr: Sequence[float], lat: float) -> str:
    """Return the Köppen code. ``tas`` °C and ``pr`` mm per month, January first."""
    if len(tas) != 12 or len(pr) != 12:
        raise ValueError("need 12 monthly values")
    t = list(tas)
    p = list(pr)
    mat = sum(t) / 12
    map_ = sum(p)
    tcold, thot = min(t), max(t)
    summer_idx = range(3, 9) if lat >= 0 else [9, 10, 11, 0, 1, 2]
    winter_idx = [i for i in range(12) if i not in summer_idx]
    ps = [p[i] for i in summer_idx]
    pw = [p[i] for i in winter_idx]
    psum, pwin = sum(ps), sum(pw)
    pdry = min(p)
    psdry, pswet = min(ps), max(ps)
    pwdry, pwwet = min(pw), max(pw)
    tmon10 = sum(1 for v in t if v > 10)

    if map_ > 0 and psum / map_ >= 0.7:
        pth = 2 * mat + 28
    elif map_ > 0 and pwin / map_ >= 0.7:
        pth = 2 * mat
    else:
        pth = 2 * mat + 14
    pth = max(pth, 0.0)

    if thot <= 10:
        return "ET" if thot > 0 else "EF"
    if map_ < 10 * pth:
        kind = "W" if map_ < 5 * pth else "S"
        return f"B{kind}{'h' if mat >= 18 else 'k'}"
    if tcold >= 18:
        if pdry >= 60:
            return "Af"
        return "Am" if pdry >= 100 - map_ / 25 else "Aw"

    if psdry < 40 and psdry < pwwet / 3:
        second = "s"
    elif pwdry < pswet / 10:
        second = "w"
    else:
        second = "f"
    if thot >= 22:
        third = "a"
    elif tmon10 >= 4:
        third = "b"
    elif tcold < -38:
        third = "d"
    else:
        third = "c"
    group = "C" if tcold > 0 else "D"
    if group == "C" and third == "d":
        third = "c"
    return f"{group}{second}{third}"


def describe(code: str) -> str:
    return DESCRIPTIONS.get(code, code)
