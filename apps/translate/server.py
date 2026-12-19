import asyncio
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import ctranslate2
import lameenc
import numpy as np
import sentencepiece
import sherpa_onnx as so
from opencc import OpenCC
from pypinyin import lazy_pinyin, Style
from starlette.applications import Starlette
from starlette.responses import JSONResponse, Response
from starlette.routing import Route

root = Path('/models')
convert = OpenCC('t2s').convert
sp = sentencepiece.SentencePieceProcessor(model_file=str(root/'sentencepiece.bpe.model'))
mt = ctranslate2.Translator(str(root), compute_type='int8', intra_threads=2)
gate = asyncio.Semaphore(1)

# Pin both model and speaker. Japanese uses pyopenjtalk's bundled mei_normal.
VOICE_MODELS = {
    'zh': 'zh/model.onnx',
    'en': 'tabs-en/en_US-lessac-medium.onnx',
    'ko': 'tabs-ko/ko_KO-kss_low.onnx',
    'vi': 'vits-piper-vi_VN-vais1000-medium/vi_VN-vais1000-medium.onnx',
}

@lru_cache(len(VOICE_MODELS))
def voice(lang):
    zh = lang == 'zh'
    model = root / VOICE_MODELS[lang]
    folder = model.parent
    vits = so.OfflineTtsVitsModelConfig(
        model=str(model),
        tokens=str(folder/'tokens.txt'),
        lexicon=str(folder/'lexicon.txt') if zh else '',
        data_dir='' if zh else str(folder/'espeak-ng-data'))
    cfg = so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=vits,num_threads=2))
    if zh:
        cfg.rule_fsts = ','.join(str(folder/f) for f in ('date.fst','number.fst','phone.fst'))
    return so.OfflineTts(cfg)



@lru_cache(128)
def translate(text, lang, target):
    if lang=='en' and text.casefold().rstrip('!.') in ('hello','hi'):
        return dict(text='Xin chào'+text[len(text.rstrip('!.')):],pinyin='')
    if lang == 'zh':
        text = convert(text)
    pieces = sp.encode(text, out_type=str)
    result = mt.translate_batch([[f'__{lang}__',*pieces,'</s>']],
        target_prefix=[[f'__{target}__']], beam_size=3, max_decoding_length=256,
        no_repeat_ngram_size=5)[0].hypotheses[0]
    out = sp.decode(result[1:]).strip()
    if target == 'zh':
        out = convert(re.sub(r'(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])','',out))
        out = out.replace('中语','中文') if 'tiếng trung' in text.lower() else out
    if not out:
        raise ValueError('empty')
    if 'zh' not in (lang,target): return dict(text=out,pinyin='')
    return dict(text=out,pinyin=re.sub(r' +([。？！ ，,、；：])',r'\1',' '.join(lazy_pinyin(text if lang=='zh' else out,style=Style.TONE))))

@lru_cache(24)
def speak(text, lang):
    if lang=='zh':
        text = convert(text)
    engine = None if lang=='ja' else voice(lang)
    encoder = lameenc.Encoder()
    encoder.set_channels(1)
    encoder.set_in_sample_rate(engine.sample_rate if engine else 48000)
    encoder.set_bit_rate(80)
    audio = bytearray()
    while text:
        limit = 42 if lang in ('zh','ja','ko') else 110
        pos = len(text)
        if pos>limit:
            pos = max([i+1 for i,c in enumerate(text[:limit]) if c in ' 。！？；，,.?!']+[0]) or limit
        part,text = text[:pos],text[pos:]
        if not any(c.isalnum() for c in part):
            continue
        if lang=='ja':
            import pyopenjtalk
            samples,_ = pyopenjtalk.tts(part,speed=.94)
            if samples.size:
                samples = samples / max(1,np.abs(samples).max()) * .86
        else:
            samples = np.asarray(engine.generate(part,sid=0,speed=0.94).samples)
        if samples.size:
            audio.extend(encoder.encode((np.clip(samples,-1,1)*32767).astype('<i2').tobytes()))
    if not audio:
        raise ValueError('empty')
    audio.extend(encoder.flush())
    return bytes(audio)

async def handle(request):
    try:
        body = await request.json()
        lang = body['lang']
        text = unicodedata.normalize('NFC', body['text']).strip()
        audio = request.url.path == '/speak'
        target = body.get('target','zh' if lang=='vi' else 'vi')
        if not audio and (target not in ('zh','vi','en','ja','ko') or target==lang or 'vi' not in (lang,target)):
            raise ValueError()
        if lang not in ('zh','vi','en','ja','ko') or len(text) > (400 if audio else 200) or not any(c.isalnum() for c in text) or '\0' in text:
            raise ValueError()
    except (ValueError,KeyError,TypeError):
        return Response(status_code=400)
    try:
        await asyncio.wait_for(gate.acquire(),timeout=4)
    except asyncio.TimeoutError:
        return Response(status_code=503, headers={'Retry-After':'3'})
    try:
        value = await asyncio.to_thread(speak,text,lang) if audio else await asyncio.to_thread(translate,text,lang,target)
        headers = {'Cache-Control':'no-store'}
        return Response(value,media_type='audio/mpeg',headers=headers) if audio else JSONResponse(value,headers=headers)
    except (ValueError, RuntimeError):
        return Response(status_code=422)
    finally:
        gate.release()

async def health(request):
    return Response('ok')

app = Starlette(routes=[Route('/health',health),*[Route('/'+k,handle,methods=['POST']) for k in ('translate','speak')]])
