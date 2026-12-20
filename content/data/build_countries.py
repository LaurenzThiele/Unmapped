import json, sys, unicodedata, re
wc_path, side_path, clues_path, out_path = sys.argv[1:5]
wc = json.load(open(wc_path, encoding='utf-8'))
side = json.load(open(side_path, encoding='utf-8'))
clues = json.load(open(clues_path, encoding='utf-8'))
UNINHABITED = {'AQ','BV','HM','GS','TF','UM','IO'}
a3to2 = {c['cca3']: c['cca2'] for c in wc}
def norm(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii','ignore').decode().lower()
    s = s.replace('&',' and ').replace('saint ','st ').replace('st. ','st ')
    return re.sub(r'[^a-z]+','',s)
names = {}
for c in wc:
    for n in [c['name']['common'], c['name']['official']] + c.get('altSpellings', []):
        names.setdefault(norm(n), c['cca2'])
MANUAL = {  # samayo name -> alpha-2, for names world-countries spells differently
 'Brunei':'BN','Cape Verde':'CV','Congo':'CG','The Democratic Republic of Congo':'CD','East Timor':'TL',
 'Falkland Islands':'FK','Fiji Islands':'FJ','Holy See (Vatican City State)':'VA','Ivory Coast':'CI',
 'Libyan Arab Jamahiriya':'LY','Micronesia, Federated States of':'FM','North Korea':'KP','South Korea':'KR',
 'Russian Federation':'RU','Swaziland':'SZ','United States':'US','Virgin Islands, British':'VG',
 'Virgin Islands, U.S.':'VI','Macedonia':'MK','North Macedonia':'MK','Palestine':'PS','Reunion':'RE',
 'Saint Helena':'SH','Svalbard and Jan Mayen':'SJ','Czech Republic':'CZ','Turkey':'TR',
 'United States Minor Outlying Islands':'UM','Heard Island and McDonald Islands':'HM',
 'South Georgia and the South Sandwich Islands':'GS','French Southern territories':'TF',
 'British Indian Ocean Territory':'IO','Bouvet Island':'BV','Antarctica':'AQ','Syria':'SY','Laos':'LA',
 'Vietnam':'VN','Iran':'IR','Moldova':'MD','Tanzania':'TZ','Bolivia':'BO','Venezuela':'VE',
 'Netherlands Antilles':None,'England':None,'Scotland':None,'Wales':None,'Northern Ireland':None,
}
# Entries that contradict well-known facts (GI, NC, VU, WF drive right; BM, NF, VI drive left): dropped, not overridden
DISPUTED = {'GI','NC','VU','WF','BM','NF','VI'}
sidemap, unmatched = {}, []
for e in side:
    n = e['country']
    code = MANUAL[n] if n in MANUAL else names.get(norm(n))
    if code is None:
        if n not in MANUAL: unmatched.append(n)
        continue
    if e.get('side') in ('left','right'):
        if code in sidemap and sidemap[code] != e['side']:
            print('CONFLICT', code, n, file=sys.stderr)
        sidemap[code] = e['side']
out = {}
for c in sorted(wc, key=lambda c: c['cca2']):
    a2 = c['cca2']
    if a2 in UNINHABITED: continue
    rec = {'name': c['name']['common'], 'lat': c['latlng'][0], 'lon': c['latlng'][1]}
    if c.get('capital'): rec['capital'] = c['capital'][0] if len(c['capital'])==1 else c['capital']
    rec['borders'] = sorted(a3to2[b] for b in c.get('borders', []) if b in a3to2)
    rec['region'] = c.get('region') or None
    rec['subregion'] = c.get('subregion') or None
    if c.get('area') and c['area'] > 0: rec['area_km2'] = c['area']
    rec['landlocked'] = c.get('landlocked')
    f = {}
    if a2 in sidemap and a2 not in DISPUTED: f['driving_side'] = sidemap[a2]
    if c.get('tld'): f['tld'] = c['tld']
    idd = c.get('idd') or {}
    if idd.get('root'):
        s = idd.get('suffixes') or []
        f['calling_code'] = idd['root'] + s[0] if len(s) == 1 else idd['root']
    if c.get('currencies'):
        f['currencies'] = [{'code': k, 'name': v.get('name'), 'symbol': v.get('symbol')} for k, v in c['currencies'].items()]
    if c.get('languages'):
        f['languages'] = list(c['languages'].values())
    rec['facts'] = f
    out[a2] = {k: v for k, v in rec.items() if v is not None}
json.dump(out, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
print('countries', len(out))
for k in ['driving_side','tld','calling_code','currencies','languages']:
    print(k, sum(1 for r in out.values() if k in r['facts']))
print('unmatched side names', unmatched)
need = set(clues['countries']) | {c['country'] for c in clues['clues']} | {x for c in clues['clues'] for x in c.get('distractors', [])}
print('missing from out', sorted(need - set(out)))
print('game countries without driving side', sorted(k for k in need if k in out and 'driving_side' not in out[k]['facts']))
print('all inhabited without side', sorted(k for k in out if 'driving_side' not in out[k]['facts']))
