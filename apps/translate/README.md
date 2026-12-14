# Local Chinese–Vietnamese translation and speech

The Learn Compose overlay runs a single worker with a read-only external Docker volume named hanlearn_mt.
Back up the volume when moving hosts. The models are separate from the web build and database.
The service does not call external APIs. It holds the most recent 128 translations and 24 audio clips in memory until eviction or restart.

## Volume contents

- Place config.json, shared_vocabulary.json, sentencepiece.bpe.model and model.bin from https://huggingface.co/jncraton/m2m100_418M-ct2-int8 in the root. The model.bin SHA256 is d6703dd9f920ff896e45c3d97b490761bed5944937b90bbe6a7245f5652542d4.
- Copy the existing course MeloTTS vits-melo-tts-zh_en directory into zh, including model.onnx, tokens.txt, lexicon.txt, FSTs and LICENSE. The model.onnx SHA256 is bf30582eb1b012250a35b1a4a80e7dfbcf8485e7bb9de0d95efbbeef0e4ad86d.
- Extract https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-vi_VN-vais1000-medium.tar.bz2 into the root. Keep the MODEL_CARD and espeak-ng-data folder. The ONNX SHA256 is df1512ef3265609f147ae23726b8c8867c6d28e60acb9ffca3545e11783b809f. Piper Vietnamese voice trained on the VAIS-1000 Vietnamese Speech Synthesis Corpus (https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus, CC BY 4.0).

Use sherpa-onnx 1.12.26 for the bundled Vietnamese frontend. Tested with ctranslate2 4.9.3, sentencepiece 0.2.3, pypinyin 0.55.0 and lameenc 1.9.0.

POST /api/v1/translate or /api/v1/speak with JSON {"lang":"zh","text":"你好"}.
The language is the source language. Translation returns text and pinyin. Speech returns MP3.
The browser accepts up to 1,000 words and starts translating after 750 ms of inactivity. It splits long input into sequential requests. Each API call accepts up to 200 characters for translation or 400 for speech.
