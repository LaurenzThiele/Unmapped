"""Source of truth for the clue content. Run to regenerate content/clues.json.

Tips are written in our own words. Only clues we are confident about belong here; when a
clue is "usually" true, the tip says so. Distractors are countries people really confuse
with the answer, and none of them may also fit the clue.
"""

from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).parent

COUNTRIES = {
    # code: (name, continent)
    "AE": ("United Arab Emirates", "Asia"), "AL": ("Albania", "Europe"),
    "AR": ("Argentina", "South America"), "AU": ("Australia", "Oceania"),
    "BD": ("Bangladesh", "Asia"), "BE": ("Belgium", "Europe"), "BG": ("Bulgaria", "Europe"),
    "BR": ("Brazil", "South America"), "CA": ("Canada", "North America"),
    "CL": ("Chile", "South America"), "CO": ("Colombia", "South America"),
    "CZ": ("Czechia", "Europe"), "DE": ("Germany", "Europe"), "DK": ("Denmark", "Europe"),
    "EE": ("Estonia", "Europe"), "ES": ("Spain", "Europe"), "FI": ("Finland", "Europe"),
    "FO": ("Faroe Islands", "Europe"), "FR": ("France", "Europe"),
    "GB": ("United Kingdom", "Europe"), "GH": ("Ghana", "Africa"), "GR": ("Greece", "Europe"),
    "HR": ("Croatia", "Europe"), "HU": ("Hungary", "Europe"), "ID": ("Indonesia", "Asia"),
    "IE": ("Ireland", "Europe"), "IL": ("Israel", "Asia"), "IN": ("India", "Asia"),
    "IS": ("Iceland", "Europe"), "IT": ("Italy", "Europe"), "JO": ("Jordan", "Asia"),
    "JP": ("Japan", "Asia"), "KE": ("Kenya", "Africa"), "KH": ("Cambodia", "Asia"),
    "KR": ("South Korea", "Asia"), "KZ": ("Kazakhstan", "Asia"), "LA": ("Laos", "Asia"),
    "LK": ("Sri Lanka", "Asia"), "LT": ("Lithuania", "Europe"), "LV": ("Latvia", "Europe"),
    "MK": ("North Macedonia", "Europe"), "MN": ("Mongolia", "Asia"),
    "MX": ("Mexico", "North America"), "MY": ("Malaysia", "Asia"), "NG": ("Nigeria", "Africa"),
    "NL": ("Netherlands", "Europe"), "NO": ("Norway", "Europe"),
    "NZ": ("New Zealand", "Oceania"), "PH": ("Philippines", "Asia"), "PL": ("Poland", "Europe"),
    "PT": ("Portugal", "Europe"), "RO": ("Romania", "Europe"), "RS": ("Serbia", "Europe"),
    "RU": ("Russia", "Europe"), "SE": ("Sweden", "Europe"), "SI": ("Slovenia", "Europe"),
    "SK": ("Slovakia", "Europe"), "SN": ("Senegal", "Africa"), "TH": ("Thailand", "Asia"),
    "TR": ("Turkey", "Asia"), "TW": ("Taiwan", "Asia"), "UA": ("Ukraine", "Europe"),
    "US": ("United States", "North America"), "UY": ("Uruguay", "South America"),
    "VN": ("Vietnam", "Asia"), "ZA": ("South Africa", "Africa"),
}

PROMPTS = {
    "script": "Which country's street sign is this?",
    "plate": "Whose licence plate is this?",
    "sign": "Where would you see this sign?",
    "drive": "Traffic keeps left here. Which country is it?",
    "road": "Which country has road lines like these?",
    "bollard": "Whose roadside bollard is this?",
}


def script(id, country, diff, lines, tip, distractors, confuse=""):
    return dict(id=id, type="script", country=country, difficulty=diff,
                visual={"kind": "script", "lines": lines}, tip=tip, confuse=confuse,
                distractors=distractors)


def plate(id, country, diff, visual, tip, distractors, confuse=""):
    return dict(id=id, type="plate", country=country, difficulty=diff,
                visual={"kind": "plate", **visual}, tip=tip, confuse=confuse,
                distractors=distractors)


def sign(id, country, diff, visual, tip, distractors, confuse=""):
    return dict(id=id, type="sign", country=country, difficulty=diff,
                visual={"kind": "sign", **visual}, tip=tip, confuse=confuse,
                distractors=distractors)


def drive(id, country, diff, tip, distractors, confuse=""):
    return dict(id=id, type="drive", country=country, difficulty=diff,
                visual={"kind": "road", "side": "left", "centre": "white-dashed",
                        "edge": "white-solid", "cars": True},
                tip=tip, confuse=confuse, distractors=distractors)


def road(id, country, diff, visual, tip, distractors, confuse=""):
    return dict(id=id, type="road", country=country, difficulty=diff,
                visual={"kind": "road", "cars": True, **visual}, tip=tip, confuse=confuse,
                distractors=distractors)


EU = "#0b3d91"
YELLOW_PLATE = "#f6c400"

CLUES = [
    # ---------------------------------------------------------------- scripts
    script("script-th", "TH", 1, ["ถนนสุขุมวิท"],
           "Thai script is full of small loops and circles at the start of letters, written "
           "without spaces between words.",
           ["KH", "LA", "LK"],
           "Lao looks similar but rounder and simpler; Khmer has taller, spikier letters."),
    script("script-kh", "KH", 2, ["ផ្លូវជាតិលេខ ៦"],
           "Khmer letters are tall and ornate, with little 'hair' curls on top and letters "
           "stacked below the line.",
           ["TH", "LA", "LK"],
           "Thai letters are simpler, each starting with a small loop."),
    script("script-kr", "KR", 1, ["서울역"],
           "Korean Hangul is built from circles and straight strokes grouped into square "
           "syllable blocks.",
           ["JP", "TW", "MN"],
           "Japanese mixes complex kanji with simple curved kana; Hangul has lots of circles."),
    script("script-jp", "JP", 1, ["箱根へようこそ"],
           "Japanese mixes complex kanji with simple, rounded hiragana (or angular katakana).",
           ["KR", "TW", "TH"],
           "Taiwan uses only Chinese characters, without the simple kana in between."),
    script("script-tw", "TW", 2, ["臺北車站"],
           "Taiwan writes only Chinese characters, in their traditional (more complex) forms, "
           "with no kana and no Hangul circles.",
           ["JP", "KR", "TH"],
           "Japanese text almost always has simple kana mixed in, like の or ようこそ."),
    script("script-gr", "GR", 1, ["Αθήνα", "Athina"],
           "Greek letters like Δ, Σ, Ω and Λ; road signs usually repeat the name in Latin "
           "letters on a second line. (Cyprus writes Greek too.)",
           ["BG", "RU", "MK"],
           "Cyrillic shares some shapes (П, Г) but has letters like Ж, Ш and Я that Greek lacks."),
    script("script-il", "IL", 1, ["ירושלים", "Jerusalem"],
           "Hebrew: square, separate letters written right to left. Israeli signs usually show "
           "Hebrew, Arabic and English.",
           ["JO", "AE", "TR"],
           "Arabic letters join up in flowing lines; Hebrew letters stand apart."),
    script("script-lk", "LK", 2, ["කොළඹ", "Colombo"],
           "Sinhala is extremely round, made almost entirely of loops. Sri Lankan signs show "
           "Sinhala, Tamil and English.",
           ["IN", "BD", "TH"],
           "Indian and Bangladeshi scripts hang from a straight line along the top."),
    script("script-bd", "BD", 3, ["ঢাকা", "Dhaka"],
           "Bengali hangs from a top line like Hindi, but its letters have sharper, triangular "
           "shapes.",
           ["LK", "TH", "KH"],
           "Hindi (Devanagari) has a similar top line with rounder, simpler letters."),
    script("script-in", "IN", 2, ["नई दिल्ली", "New Delhi"],
           "Hindi in Devanagari: letters hang from a continuous horizontal line along the top.",
           ["BD", "LK", "TH"],
           "Bengali also has a top line, but with more angular, triangular letters."),
    script("script-ua", "UA", 2, ["Київ", "вулиця Січових Стрільців"],
           "The Cyrillic letters і, ї and є only appear in Ukrainian.",
           ["RU", "BG", "RS"],
           "Russian uses ы and э instead, which Ukrainian never does."),
    script("script-ru", "RU", 2, ["Центральный рынок"],
           "Russian uses the letters ы and э, which Ukrainian, Bulgarian and Serbian lack.",
           ["UA", "BG", "RS"],
           "Ukrainian has і, ї, є; Serbian has ј, ћ, ђ."),
    script("script-bg", "BG", 3, ["Добре дошли в България"],
           "Bulgarian uses ъ as a real vowel in the middle of words (България, път) and has no "
           "ы or э.",
           ["RU", "UA", "RS"],
           "Russian has ы and э; Ukrainian has і and ї."),
    script("script-rs", "RS", 3, ["Улица Јована Цвијића"],
           "Serbian Cyrillic has ј, ћ, ђ, љ, њ and џ. Serbia also writes in Latin letters "
           "(ć, č, đ). North Macedonia and Montenegro use ј too.",
           ["RU", "BG", "UA"],
           "Russian and Bulgarian never use the Latin-looking ј."),
    script("script-mn", "MN", 2, ["Сүхбаатарын талбай"],
           "Mongolian Cyrillic adds ө and ү and is full of double vowels (аа, үү).",
           ["RU", "BG", "UA"],
           "Kazakh also has ө and ү, but adds ә, ғ, қ and ң."),
    script("script-kz", "KZ", 3, ["Алматы қаласы"],
           "Kazakh Cyrillic adds ә, ғ, қ, ң, ө, ұ, ү and і. Signs often repeat the text in "
           "Russian.",
           ["RU", "UA", "BG"],
           "Mongolian has ө and ү but not қ, ғ or ә."),
    script("script-pl", "PL", 1, ["Łódź Fabryczna"],
           "Polish has ł, ż, ś, ć, ń, ą and ę, and many 'sz', 'cz' and 'rz' pairs.",
           ["CZ", "SK", "HR"],
           "Czech uses háčeks (č, ř, š) instead of Polish dots and acute accents."),
    script("script-cz", "CZ", 2, ["Městský úřad"],
           "Czech is the only language with ř, ě and ů.",
           ["SK", "PL", "SI"],
           "Slovak looks close, but has ľ, ô and ä instead of ř, ě and ů."),
    script("script-sk", "SK", 3, ["Námestie Ľudovíta Štúra"],
           "Slovak has ľ, ĺ, ô and ä, which Czech does not.",
           ["CZ", "PL", "SI"],
           "Czech has ř, ě and ů, which Slovak does not."),
    script("script-hu", "HU", 1, ["Fő utca"],
           "Hungarian is the only language with the double-acute ő and ű. 'utca' means street.",
           ["RO", "SK", "EE"],
           "Estonian and Finnish have ä and ö, but never ő or ű."),
    script("script-ro", "RO", 2, ["Piața Unirii"],
           "Romanian has ș and ț (with a comma below) plus ă, â and î.",
           ["HU", "IT", "AL"],
           "Turkish has ş and ç with a cedilla, and the dotless ı."),
    script("script-tr", "TR", 1, ["Atatürk Bulvarı"],
           "Turkish has the dotless ı and ğ, plus ş, ç, ö and ü.",
           ["RO", "HU", "AL"],
           "Romanian has ș and ț but never ı or ğ."),
    script("script-is", "IS", 2, ["Þingvellir"],
           "Icelandic is the only language that still uses þ (thorn), together with ð.",
           ["FO", "NO", "DK"],
           "Faroese uses ð but not þ; Norwegian and Danish use ø and æ."),
    script("script-vn", "VN", 1, ["Đường Nguyễn Huệ"],
           "Vietnamese stacks accents on vowels (ễ, ệ, ố) and uses đ, ơ and ư.",
           ["PH", "ID", "MY"],
           "Filipino, Indonesian and Malay use plain Latin letters with almost no accents."),
    script("script-dk", "DK", 2, ["Østergade"],
           "Danish uses ø, æ and å; streets end in '-gade'.",
           ["NO", "SE", "FI"],
           "Norway writes '-gata' or '-gate'; Sweden '-gatan' with ä and ö instead of æ and ø."),
    script("script-no", "NO", 2, ["Storgata"],
           "Norwegian streets end in '-gata' or '-gate'; the language uses ø, æ and å.",
           ["DK", "SE", "FI"],
           "Denmark writes '-gade'; Sweden '-gatan'."),
    script("script-se", "SE", 2, ["Drottninggatan"],
           "Swedish streets end in '-gatan'; the language uses ä, ö and å (never ø or æ).",
           ["NO", "DK", "FI"],
           "Norway writes '-gata' or '-gate'; Denmark '-gade'."),
    script("script-fi", "FI", 2, ["Kauppakatu"],
           "Finnish is full of double letters (pp, aa, kk); streets end in '-katu' or '-tie'.",
           ["EE", "SE", "HU"],
           "Estonian looks close but has õ and uses 'tänav' or 'maantee'."),
    script("script-ee", "EE", 2, ["Tõnismägi", "Pärnu maantee"],
           "Only Estonian uses õ. Roads are 'maantee', streets 'tänav'.",
           ["FI", "LV", "LT"],
           "Finnish has ä and ö but never õ."),
    script("script-lt", "LT", 2, ["Vilniaus gatvė"],
           "Lithuanian has ė, ų and į; 'gatvė' means street.",
           ["LV", "EE", "PL"],
           "Latvian uses macrons (ā, ē, ī) and the word 'iela'."),
    script("script-lv", "LV", 2, ["Brīvības iela"],
           "Latvian has macrons (ā, ē, ī, ū) and comma letters (ķ, ļ, ņ); 'iela' means street.",
           ["LT", "EE", "PL"],
           "Lithuanian uses ė and ų and the word 'gatvė'."),
    script("script-al", "AL", 3, ["Rruga e Kavajës"],
           "Albanian uses ë and ç, and 'Rruga' (street) is everywhere, often with a double 'rr'.",
           ["HR", "RO", "TR"],
           "Turkish has ç too, but also ş, ğ and the dotless ı."),
    # ---------------------------------------------------------------- plates
    plate("plate-nl", "NL", 1,
          {"bg": YELLOW_PLATE, "text": "GJ-457-K", "left": {"color": EU, "label": "NL", "eu": True}},
          "Dutch plates are long and yellow, with the blue EU strip on the left.",
          ["BE", "DE", "FR"],
          "Luxembourg also has yellow EU plates; UK rear plates are yellow without the strip."),
    plate("plate-gb", "GB", 1, {"bg": YELLOW_PLATE, "text": "AB12 CDE"},
          "UK plates are yellow at the back and white at the front, usually without a blue "
          "EU strip.",
          ["IE", "NL", "BE"],
          "Dutch yellow plates always have the blue EU strip."),
    plate("plate-be", "BE", 2,
          {"bg": "#ffffff", "text": "1-ABC-234", "textColor": "#b3121b",
           "left": {"color": EU, "label": "B", "eu": True}},
          "Belgian plates are white with red letters.",
          ["NL", "FR", "DE"],
          "Every other EU country uses black letters."),
    plate("plate-fr", "FR", 1,
          {"bg": "#ffffff", "text": "AB-123-CD", "left": {"color": EU, "label": "F", "eu": True},
           "right": {"color": EU, "label": "75"}},
          "French plates have blue strips at both ends: the EU strip and a regional strip with "
          "the department number.",
          ["DE", "ES", "BE"],
          "Italy also has blue at both ends; most other countries only on the left."),
    plate("plate-pt", "PT", 2,
          {"bg": "#ffffff", "text": "AA-00-AA", "left": {"color": EU, "label": "P", "eu": True},
           "right": {"color": "#f2c500", "label": "24"}},
          "Portuguese plates have a yellow strip on the right-hand side.",
          ["ES", "FR", "IT"],
          "French and Italian plates have a blue right-hand strip."),
    plate("plate-br", "BR", 1,
          {"bg": "#ffffff", "text": "ABC1D23", "top": {"color": "#1d4fa0", "label": "BRASIL"}},
          "Brazil uses the Mercosur plate: white with a blue band across the top.",
          ["MX", "CL", "CO"],
          "Argentina and Uruguay use the same design, with their own name in the band."),
    plate("plate-ar", "AR", 1,
          {"bg": "#ffffff", "text": "AB 123 CD",
           "top": {"color": "#1d4fa0", "label": "REPUBLICA ARGENTINA"}},
          "Argentina uses the Mercosur plate: white with a blue band across the top.",
          ["CL", "MX", "CO"],
          "Chile, Mexico and Colombia have no blue Mercosur band."),
    plate("plate-id", "ID", 2,
          {"bg": "#1a1a1a", "text": "B 1234 XYZ", "textColor": "#f2f2f2"},
          "Indonesian plates are traditionally black with white text (newer ones are white "
          "with black text).",
          ["TH", "PH", "JP"],
          "Malaysia also has black plates; Thai plates are white with Thai script."),
    plate("plate-jp", "JP", 2,
          {"bg": "#f6d200", "text": "12-34", "header": "品川 580", "kana": "あ",
           "shape": "short"},
          "Japanese plates are small and nearly square. Yellow ones belong to kei cars; "
          "regular cars have white plates with green text.",
          ["KR", "TW", "TH"],
          "Korean plates are long and white with Hangul."),
    plate("plate-ru", "RU", 2,
          {"bg": "#ffffff", "text": "А123ВС", "regionBox": {"code": "77", "suffix": "RUS"}},
          "Russian plates have a separate box on the right with the region number and a small "
          "flag, and no strip on the left.",
          ["UA", "PL", "LT"],
          "Ukrainian plates have a blue and yellow flag strip on the left."),
    plate("plate-ua", "UA", 2,
          {"bg": "#ffffff", "text": "AA 1234 BB", "left": {"color": "#0057b8", "label": "UA",
                                                          "flag": "ua"}},
          "Ukrainian plates have a small blue-and-yellow flag with 'UA' on the left.",
          ["RU", "PL", "RO"],
          "Russian plates put the flag and region number on the right."),
    plate("plate-ke", "KE", 2, {"bg": YELLOW_PLATE, "text": "KCA 123A"},
          "Kenyan rear plates are yellow, and the registration starts with K.",
          ["NG", "GH", "SN"],
          "Nigerian and Ghanaian plates are white."),
    plate("plate-il", "IL", 2,
          {"bg": YELLOW_PLATE, "text": "12-345-67",
           "left": {"color": EU, "label": "IL", "flag": "il"}},
          "Israeli plates are yellow with a blue strip on the left showing the flag and 'IL'.",
          ["JO", "TR", "AE"],
          "Dutch plates are also yellow, but the strip has EU stars and 'NL'."),
    plate("plate-tr", "TR", 1,
          {"bg": "#ffffff", "text": "34 ABC 123", "left": {"color": EU, "label": "TR"}},
          "Turkish plates are white with a blue 'TR' strip but no EU stars; the first two "
          "digits are the province.",
          ["GR", "BG", "RO"],
          "Greek, Bulgarian and Romanian plates carry the EU stars."),
    # ---------------------------------------------------------------- signs
    sign("sign-pl-warning", "PL", 2,
         {"shape": "triangle", "bg": "#ffd200", "border": "#d1001f", "symbol": "exclaim"},
         "Polish warning signs are yellow with a thin red border.",
         ["CZ", "DE", "NL"],
         "Sweden, Finland and Iceland also use yellow warning triangles; most of Europe uses "
         "white."),
    sign("sign-us-diamond", "US", 1,
         {"shape": "diamond", "bg": "#ffd200", "border": "#111111", "symbol": "curve"},
         "Yellow diamond warning signs are standard across the Americas, Australia and much "
         "of East Asia.",
         ["DE", "GB", "FR"],
         "European warning signs are triangles."),
    sign("sign-mx-alto", "MX", 2,
         {"shape": "octagon", "bg": "#d1001f", "border": "#ffffff", "text": "ALTO"},
         "Mexico's stop signs say ALTO.",
         ["BR", "ES", "US"],
         "Brazil and most of South America write PARE; Spain uses STOP."),
    sign("sign-br-pare", "BR", 2,
         {"shape": "octagon", "bg": "#d1001f", "border": "#ffffff", "text": "PARE"},
         "Brazil's stop signs say PARE (as do Argentina, Chile and Colombia).",
         ["MX", "ES", "US"],
         "Mexico writes ALTO."),
    sign("sign-jp-stop", "JP", 1,
         {"shape": "inverted-triangle", "bg": "#d1001f", "border": "#ffffff", "text": "止まれ"},
         "Japan's stop sign is a red inverted triangle reading 止まれ.",
         ["KR", "TW", "TH"],
         "Most countries use an octagon."),
    sign("sign-th-stop", "TH", 2,
         {"shape": "octagon", "bg": "#d1001f", "border": "#ffffff", "text": "หยุด"},
         "Thai stop signs say หยุด in Thai script.",
         ["KH", "LA", "MY"],
         "Laos writes ຢຸດ in the similar-looking Lao script."),
    sign("sign-ca-arret", "CA", 2,
         {"shape": "octagon", "bg": "#d1001f", "border": "#ffffff", "text": "ARRÊT"},
         "ARRÊT on a stop sign means Quebec, Canada (sometimes ARRÊT STOP).",
         ["FR", "BE", "US"],
         "France and Belgium use STOP."),
    sign("sign-il-stop", "IL", 3,
         {"shape": "octagon", "bg": "#d1001f", "border": "#ffffff", "symbol": "hand"},
         "Israel's stop sign shows a white hand instead of a word.",
         ["JO", "AE", "TR"],
         "Arabic-speaking neighbours write the word for stop on the octagon; Israel uses only the hand."),
    # ---------------------------------------------------------------- driving side
    drive("drive-gb", "GB", 1,
          "The UK and Ireland drive on the left; the rest of Europe drives on the right.",
          ["FR", "DE", "ES"],
          "Ireland drives on the left too, as do Malta and Cyprus; everywhere else in Europe is right."),
    drive("drive-ie", "IE", 1,
          "Ireland drives on the left, like the UK.",
          ["FR", "ES", "BE"],
          "The UK drives on the left too: Ireland has bilingual Irish-English signs and white rear plates."),
    drive("drive-jp", "JP", 1,
          "Japan drives on the left; South Korea and Taiwan drive on the right.",
          ["KR", "TW", "PH"],
          "Thailand, Malaysia and Indonesia also drive on the left; Japan is the only one with kanji and kana."),
    drive("drive-th", "TH", 2,
          "Thailand drives on the left; its neighbours Cambodia and Laos drive on the right.",
          ["KH", "LA", "VN"],
          "Malaysia and Indonesia also drive on the left; Thai script on signs settles it."),
    drive("drive-id", "ID", 2,
          "Indonesia and Malaysia drive on the left; the Philippines drives on the right.",
          ["PH", "VN", "KH"],
          "Malaysia, Thailand and East Timor also drive on the left; the Philippines and Vietnam do not."),
    drive("drive-ke", "KE", 2,
          "Kenya (and most of East and southern Africa) drives on the left; West Africa drives "
          "on the right.",
          ["NG", "GH", "SN"],
          "Uganda and Tanzania also drive on the left; Ethiopia, Rwanda and Burundi drive on the right."),
    drive("drive-za", "ZA", 1,
          "South Africa drives on the left.",
          ["NG", "GH", "BR"],
          "Its neighbours Namibia, Botswana, Zimbabwe, Mozambique, Eswatini and Lesotho drive on the left too."),
    # ---------------------------------------------------------------- road lines
    road("road-no", "NO", 2,
         {"side": "right", "centre": "yellow-dashed", "edge": "white-solid"},
         "Norway has a yellow centre line and white edge lines. Finland does too; Sweden's "
         "centre lines are white.",
         ["SE", "DK", "DE"],
         "Sweden, Denmark and Germany use white centre lines."),
    road("road-za", "ZA", 2,
         {"side": "left", "centre": "white-dashed", "edge": "yellow-solid"},
         "South Africa has yellow edge lines and a white centre line (as do Botswana, Eswatini "
         "and Lesotho).",
         ["AU", "GB", "NZ"],
         "Australia, the UK and New Zealand also drive on the left, but their edge lines are white."),
    road("road-us", "US", 1,
         {"side": "right", "centre": "yellow-double", "edge": "white-solid"},
         "The US uses a yellow centre line (often doubled) with white edge lines, like most "
         "of the Americas.",
         ["GB", "FR", "DE"],
         "In Europe nearly all lines are white."),
    # ---------------------------------------------------------------- bollards
    dict(id="bollard-pl", type="bollard", country="PL", difficulty=3,
         visual={"kind": "bollard", "body": "#f7f7f2", "cap": None,
                 "bands": [{"top": 0.14, "height": 0.12, "color": "#d1001f"}]},
         tip="Polish bollards are white with a red band that wraps all the way around.",
         confuse="Czech, Slovak and German bollards are also white, but their band is black.",
         distractors=["CZ", "DE", "SK"]),
]


def build() -> dict:
    slugs = json.loads((HERE / "plonkit_slugs.json").read_text())
    countries = {
        code: {"name": name, "continent": cont, "plonkit": slugs.get(code)}
        for code, (name, cont) in sorted(COUNTRIES.items())
    }
    clues = []
    for c in CLUES:
        c = {**c, "prompt": PROMPTS[c["type"]]}
        clues.append(c)
    validate(countries, clues)
    return {"version": 1, "countries": countries, "clues": clues}


def validate(countries: dict, clues: list) -> None:
    """Refuse to write content with a hole in it: the game trusts this file."""
    problems = []
    ids = [c["id"] for c in clues]
    problems += [f"duplicate id {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    for c in clues:
        where = c["id"]
        for code in [c["country"], *c["distractors"]]:
            if code not in countries:
                problems.append(f"{where}: unknown country {code}")
        if len(set(c["distractors"])) != 3 or c["country"] in c["distractors"]:
            problems.append(f"{where}: needs three distinct wrong options")
        if not countries.get(c["country"], {}).get("plonkit"):
            problems.append(f"{where}: answer has no Plonk It guide")
        if c["difficulty"] not in (1, 2, 3):
            problems.append(f"{where}: difficulty must be 1-3")
        for field in ("tip", "confuse", "prompt"):
            if not c.get(field, "").strip():
                problems.append(f"{where}: empty {field}")
    if problems:
        raise SystemExit("content problems:\n  " + "\n  ".join(problems))


if __name__ == "__main__":
    out = HERE / "clues.json"
    out.write_text(json.dumps(build(), ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {out}: {len(CLUES)} clues")
