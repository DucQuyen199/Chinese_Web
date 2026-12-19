"""Offline narration. Run in the voice build container once per language."""
import json, pathlib, sys, lameenc, numpy as np
from pathlib import Path
lang=sys.argv[1]
if lang=='ja':
    import pyopenjtalk
    def voice(text):
        x,sr=pyopenjtalk.tts(text,speed=.92)
        return x,sr
else:
    import sherpa_onnx as so
    folder=next(Path('/tmp').glob('vits-*'+('ko_KO' if lang=='ko' else 'en_US')+'*'))
    cfg=so.OfflineTtsVitsModelConfig(model=str(next(folder.glob('*.onnx'))),tokens=str(folder/'tokens.txt'),data_dir=str(folder/'espeak-ng-data'))
    tts=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=cfg,num_threads=1)))
    def voice(text):
        a=tts.generate(text+', '+text+'.' if lang=='ko' and len(text)==1 else text,sid=0,speed=.62 if len(text)==1 else .91)
        return np.array(a.samples),tts.sample_rate
out=Path('/web/public/voices')/lang
out.mkdir(parents=True,exist_ok=True)
examples = [{ 'id': item['id'], lang: (item['letter']+' is for '+item['example']+'.' if lang=='en' else item['example'])} for item in json.load(open('/web/catalog/scripts.json'))[lang]]
for lesson in json.load(open('/web/catalog/world.json'))+[{'cards':examples+json.load(open('/web/catalog/dialogs.json'))['extra']}]+[{'cards':g} for g in json.load(open('/web/catalog/worldExtra.json'))]:
    for card in lesson['cards']:
        path=out/(str(card['id'])+'.mp3')
        if path.exists(): continue
        x,sr=voice(card[lang])
        assert len(x)>sr/8 and np.abs(x).max()>0,card
        enc=lameenc.Encoder()
        enc.set_in_sample_rate(sr)
        enc.set_channels(1)
        enc.set_bit_rate(96)
        audio=(x/np.abs(x).max()*26000).astype('<i2')
        path.write_bytes(enc.encode(audio.tobytes())+enc.flush())
        print(path,round(len(x)/sr,2),flush=True)