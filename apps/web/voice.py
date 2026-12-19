"""Render Putonghua audio with a local MeloTTS zh_en ONNX model."""
import json
import pathlib
import sys
from collections import Counter, defaultdict

import numpy as np
import onnxruntime as ort
from pypinyin import lazy_pinyin, Style
from pypinyin.contrib.tone_convert import to_tone3
from tones import RATE, encode

root = pathlib.Path(sys.argv[1])
opt = ort.SessionOptions()
opt.intra_op_num_threads = 1
sess = ort.InferenceSession(str(root/'model.onnx'), opt)
tokens = {a:int(b) for a,b in (line.split() for line in open(root/'tokens.txt'))}

# Associate standard Pinyin initials and finals with the model's acoustic symbols.
codes = defaultdict(Counter)
for line in open(root/'lexicon.txt'):
    z,*p = line.split()
    if len(z)==1 and '\u4e00' <= z <= '\u9fff' and len(p)==4:
        syllable = lazy_pinyin(z,style=Style.NORMAL)[0]
        codes[syllable][tuple(p[:2])] += 1
codes['shei'][('sh','ei')] = 1
codes['dei'][('d','ei')] = 1

def render(seq,speed):
    ids,tones = [0],[0]
    for p,n in seq:
        ids.extend([tokens[p],0])
        tones.extend([n,0])
    args = dict(x=[ids],x_lengths=[len(ids)],tones=[tones],sid=[1],
                noise_scale=[.45],length_scale=[1/speed],noise_scale_w=[.2])
    return sess.run(None,args)[0].flatten()

def parse(p):
    p = to_tone3(p.lower(),neutral_tone_with_five=True).replace('ü','v')
    if p in ('r5','r'): return ('er',5)
    if p[-1].isdigit(): return p[:-1],int(p[-1])
    return p,5

def reading(z):
    p=' '.join(lazy_pinyin(z,style=Style.TONE))
    return (p.replace('mā mā','mā ma').replace('nǎ ér','nǎ r')
             .replace('zǎo shàng','zǎo shang').replace('yào bù yào','yào bu yào')
             .replace('zhǔn bèi dé','zhǔn bèi de').replace('duō shǎo','duō shao')
             .replace('yì diǎn ér','yì diǎn r').replace('yìng fù','yìng fu').replace('mó hú','mó hu'))

def phones(z,p):
    syllables = [parse(x) for x in p.split()]
    text = []
    for j,(sy,tone) in enumerate(syllables):
        if sy in '，。？！、':
            text.append((',' if sy in '，、' else '?' if sy=='？' else '.',0))
            continue
        if j+1 < len(syllables):
            _,nt = syllables[j+1]
            if tone==3 and nt==3: tone=2
            if sy=='bu' and tone==4 and nt==4: tone=2
            if sy=='yi' and tone==1 and z[j]=='一' and nt<=4 and (j==0 or z[j-1]!='第'):
                tone=2 if nt==4 else 4
        if not codes[sy]: raise ValueError((z,sy,tone))
        a,b = codes[sy].most_common(1)[0][0]
        text.extend([(a,tone),(b,tone)])
    return text

def generate(text):
    # Pause around isolated words and retain a margin on both sides of speech.
    for attempt,speed in enumerate([.90,.83,.78,.87,.80,.83,.76,.88,.86,.86]):
        seq = [('_',0)]+([(',',0)] if (len(text)<=2 or speed==.83) and attempt!=5 else [])+text
        if seq[-1][1]: seq.append(('!' if attempt>=4 else '.',0))
        data = render(seq+[('_',0)],speed)
        active = np.flatnonzero(abs(data)>max(.0015,np.max(abs(data))*.04))
        if np.max(abs(data))>(.021 if attempt<4 else .009) and len(active)>250 and active[-1]-active[0]>RATE*max(.145,len(text)*.055):
            data=data[max(0,active[0]-RATE//8):active[-1]+RATE//5]
            return np.pad(data,(RATE//15,RATE//7))
    raise ValueError('Insufficient voiced audio')

def read(name):
    return json.load(open('catalog/'+name+'.json'))

selected=set(sys.argv[2:])
scenes = [{'z':s['talk']} for s in read('scenes')]
failures=[]
for prefix,rows in [('w',read('hsk')),('s',read('units')),('d',scenes),('x',read('extra'))]:
    for i,w in enumerate(rows):
        name=prefix+str(i)
        if selected and name not in selected: continue
        z=w['z']
        p=reading(z) if prefix=='d' or (prefix=='x' and '。' not in z and '？' not in z) else w['p']
        try:
            seq=phones(z,p)
            try:
                audio=generate(seq)
            except ValueError:
                # Use the same initial and final as a carrier for tones.py.
                if len(seq)!=2 or seq[0][1]==5: raise
                audio=generate([(symbol,1) for symbol,tone in seq])
            encode(audio,pathlib.Path('public/audio/'+name+'.mp3'))
        except ValueError:
            failures.append(name)
            print('failed',name,flush=True)
        if i%20==0 or selected: print(name,p,flush=True)
if failures: raise ValueError(failures)
print('done')