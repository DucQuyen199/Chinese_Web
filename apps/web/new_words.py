import json,pathlib
from pypinyin import lazy_pinyin,Style
w=json.load(open('catalog/hsk.json'))[:1200]
for level in (5,6):
    source={x['simplified']:x for x in json.load(open(f'/source/wordlists/exclusive/old/{level}.json'))}
    for i,line in enumerate(open('words.txt')):
        if 5+i//15!=level:continue
        terms=line.strip().split('|')
        assert len(terms)==10
        for term in terms:
            z,v=term.split(' ',1)
            assert z in source and z not in {e['z'] for e in w},z
            p=' '.join(lazy_pinyin(z,style=Style.TONE))
            choices=[a['transcriptions']['pinyin'].lower() for a in source[z]['forms']]
            if p not in choices:print(z,p,choices)
            w.append(dict(z=z,p=p,v=v,l=level))
assert len(w)==1500

with open('catalog/hsk.json','w') as f:
    f.write('[\n'+',\n'.join('  '+json.dumps(x,ensure_ascii=False) for x in w)+'\n]\n')