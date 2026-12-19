"""Make the four citation tones distinct on isolated syllables with Praat PSOLA."""
import pathlib, json, os
import numpy as np
import miniaudio, lameenc
import parselmouth as pm
from parselmouth.praat import call
from pypinyin.contrib.tone_convert import to_tone3

RATE=44100
curves={
    1: [268,268,267,266,265],
    2: [214,207,225,254,291],
    3: [218,191,174,188,242],
    4: [294,277,239,205,177],
}
def adjust(signal,tone):
    sound=pm.Sound(signal, RATE)
    pitch=sound.to_pitch(.005,125,385)
    frames=pitch.xs()
    energy=np.array([np.std(signal[max(0,int(t*RATE)-320):int(t*RATE)+320]) for t in frames])
    voiced=frames[(pitch.selected_array['frequency']>0) & (energy > .10 * max(energy))]
    if len(voiced)<13:raise ValueError('short voiced region')
    man=call(sound,'To Manipulation',.005,125,385)
    tier=call(man,'Extract pitch tier')
    call(tier,'Remove points between',0,sound.duration)
    for t,f in zip(np.linspace(voiced[0],voiced[-1],5),curves[tone]):
        call(tier,'Add point',float(t),f)
    call([tier,man],'Replace pitch tier')
    final=call(man,'Get resynthesis (overlap-add)')
    return final.values[0]
def encode(y,path):
    enc=lameenc.Encoder()
    enc.set_bit_rate(80)
    enc.set_in_sample_rate(RATE)
    enc.set_channels(1)
    enc.set_quality(3)
    path.write_bytes(enc.encode((y*(28500/max(abs(y)))).astype(np.int16).tobytes())+enc.flush())

if __name__=='__main__':
    for prefix,source in [('w','hsk'),('x','extra')]:
        if os.getenv('PREFIX') and os.getenv('PREFIX')!=prefix:continue
        for i,w in enumerate(json.load(open('catalog/'+source+'.json'))):
            if len(w['z'])!=1:continue
            t=to_tone3(w['p'].lower())[-1]
            if t not in '1234':continue
            name=prefix+str(i)+'.mp3'
            path=pathlib.Path('public/audio')/name
            if not path.exists():continue
            if os.getenv('LIMIT') and (prefix=='x' or i>=int(os.environ['LIMIT'])):continue
            y=np.array(miniaudio.decode_file(str(path),nchannels=1,sample_rate=RATE).samples,dtype=float)/32768
            try:encode(adjust(y,int(t)),pathlib.Path(os.getenv('OUT','public/audio'))/name)
            except ValueError as e:print(name,w['z'],e)
    print('tones complete')