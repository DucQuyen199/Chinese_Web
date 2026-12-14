FROM python:3.11-slim
WORKDIR /app
RUN pip install --no-cache-dir ctranslate2 sentencepiece sherpa-onnx numpy pypinyin opencc-python-reimplemented uvicorn starlette lameenc
RUN pip install --no-cache-dir sherpa-onnx==1.12.26
RUN pip install --no-cache-dir pyopenjtalk-plus==0.4.1.post10
COPY *.py ./
USER 65534
ENV OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=1
CMD ["uvicorn","server:app","--host","0.0.0.0","--port","8080","--limit-concurrency","20","--no-access-log"]