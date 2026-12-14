"""Balance short clips after synthesis. Requires miniaudio, lameenc, numpy."""
import glob
import lameenc
import miniaudio
import numpy as np
for path in glob.glob('public/audio/*.mp3'):
    audio=miniaudio.decode_file(path,nchannels=1,sample_rate=24000)
    x=np.array(audio.samples,dtype=np.float64)
    rms=np.sqrt(np.mean(x*x))
    assert rms>12,path
    gain=min(2800/rms,24500/max(abs(x)))
    if 0.85<gain<1.2:continue
    enc=lameenc.Encoder()
    enc.set_bit_rate(96)
    enc.set_in_sample_rate(24000)
    enc.set_channels(1)
    enc.set_quality(2)
    result=enc.encode((x*gain).astype(np.int16).tobytes())+enc.flush()
    open(path,'wb').write(result)