FROM python:3.11-slim
WORKDIR /app
RUN pip install --no-cache-dir "psycopg[binary,pool]>=3.2,<4" "uvicorn>=0.34,<1" "starlette>=0.47,<2"
COPY *.py ./
USER 65534
CMD ["uvicorn","server:app","--host","0.0.0.0","--port","8080","--limit-concurrency","48","--timeout-keep-alive","3","--no-access-log"]