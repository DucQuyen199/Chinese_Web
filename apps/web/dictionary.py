"""Run python dictionary.py CVDICT.u8 with pypinyin==0.55.0."""
import json, re, sys
from pathlib import Path
from functools import cache
from pypinyin.contrib.tone_convert import to_tone

@cache
def tone(s):
    return to_tone(s.replace('u:', 'ü').replace('U:', 'Ü'))

rows = []
for line in Path(sys.argv[1]).read_text(encoding='utf-8-sig').splitlines():
    if not line.strip() or line.startswith('#'):
        continue
    traditional, simplified, raw, meaning = re.fullmatch(
        r'(\S+) (\S+) \[(.*?)\] /(.+)/', line.strip()).groups()
    pinyin = ' '.join(map(tone, raw.split()))
    rows.append([simplified, traditional, pinyin, meaning.replace('/', ' · ')])
print(len(rows), rows[:2])
Path('public/cvdict.json').write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')), encoding='utf8')