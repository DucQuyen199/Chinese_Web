"""Build the compressed JSON Lines files from Kaikki, KRDICT and JMdict."""
import gzip,json,re,sys,zipfile
from pathlib import Path
from collections import Counter
from pykakasi import kakasi
from korean_romanizer.romanizer import Romanizer

src=Path(sys.argv[1])
out=Path(sys.argv[2])
out.mkdir(exist_ok=True)
files={l:gzip.open(out/(l+'.jsonl.gz'),'wt',encoding='utf8',compresslevel=5) for l in ('en','ko','ja')}
count=Counter()
def emit(lang,word,meaning,source,reading='',roman='',pos='',aliases=None):
    if not word.strip() or not meaning.strip() or len(word)>150:return
    obj=dict(word=word.strip(),meaning=meaning[:2500],source=source,reading=reading,roman=roman,pos=pos,aliases=aliases or [])
    files[lang].write(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
    count[lang]+=1

def romanize(word):
    try:return Romanizer(word).romanize()
    except (IndexError,KeyError,ValueError):return ''

def fields(node):
    if isinstance(node,list):
        for part in node: yield from fields(part)
    if isinstance(node,dict):
        if node.get('lang')=='vi' and node.get('data',{}).get('class') in ('lemma','def') and isinstance(node['content'],str):
            yield node['content']
        yield from fields(node.get('content'))

with zipfile.ZipFile(src/'kr.zip') as z:
    for name in z.namelist():
        if name.startswith('term_bank_'):
            for row in json.loads(z.read(name)):
                word=row[0]
                if not re.search('[가-힣]',word):continue
                gloss=' · '.join(dict.fromkeys(fields(row[5])))
                emit('ko',word,gloss,'krdict',row[1],romanize(word),row[2].replace('\xa0',' '))
print(count,flush=True)
for line in gzip.open(src/'vi.gz','rt',encoding='utf8'):
    r=json.loads(line)
    l=r.get('lang_code')
    if l not in files or r.get('pos')=='romanization':continue
    meaning=' · '.join(dict.fromkeys(g for sense in r.get('senses',[]) for g in sense.get('glosses',[]) if g and not g.startswith('Rōmaji của')))
    ipa=next((s['ipa'] for s in r.get('sounds',[]) if s.get('ipa')),'')
    roman=next((s['form'] for s in r.get('forms',[]) if 'romanization' in s.get('tags',[])),'')
    emit(l,r['word'],meaning,'wiki',ipa,roman,r.get('pos_title',''))
print(count,flush=True)
k=kakasi()
with zipfile.ZipFile(src/'jm.zip') as z:
    for line in z.open(z.namelist()[0]):
        if not line.startswith(b'{"id"'):continue
        entry=json.JSONDecoder().raw_decode(line.decode().rstrip(',\r\n'))[0]
        kana=[a['text'] for a in entry['kana']]
        variants=[a['text'] for a in entry['kanji']]+kana
        gloss=' · '.join(dict.fromkeys(g['text'] for sense in entry['sense'] for g in sense['gloss']))
        roman=''.join(p['hepburn'] for p in k.convert(kana[0]))
        emit('ja',variants[0],gloss,'jmdict',kana[0],roman,'',variants[1:])
for f in files.values():f.close()
print(count,flush=True)
