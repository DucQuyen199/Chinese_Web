import json,miniaudio
from collections import Counter
words=json.load(open('catalog/hsk.json'))
units=json.load(open('catalog/units.json'))
assert Counter(w['l'] for w in words)=={1:150,2:150,3:300,4:600}
assert len(units)==len(json.load(open('catalog/notes.json')))==120
assert len({(w['z'],w['p'],w['v']) for w in words})==1200
assert all(all(w.values()) for w in words+units)
chars=set(''.join(w['z'] for w in words))
for ch in chars:
    data=json.load(open('public/strokes/'+ch+'.json'))
    assert len(data['medians'])==len(data['strokes'])>0 and all(data['medians'])
print(len(chars),'glyphs')
for prefix,items in [('w',words),('x',json.load(open('catalog/extra.json'))),('s',units),('d',[{'z':s['talk']} for s in json.load(open('catalog/scenes.json'))])]:
    durations=[]
    for i,item in enumerate(items):
        d=miniaudio.decode_file('public/audio/'+prefix+str(i)+'.mp3',nchannels=1,sample_rate=22050)
        assert max(map(abs,d.samples))>8000 and d.duration>.4,(i,item)
        durations.append((round(d.duration,2),item['z']))
    print(len(items),min(durations),max(durations))
deck=sorted(words,key=lambda x:x['l'])
for a,b in [(719,720),(729,730)]:deck[a],deck[b]=deck[b],deck[a]
for i,s in enumerate(units):
    group=deck[i*10:i*10+10]
    assert any(w['z'] in s['z'] for w in group),(i,s)
    for w in group:assert len(set(t['z'] for t in group if t['p']!=w['p']))>=3
print('120 units verified')