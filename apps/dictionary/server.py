import asyncio
from collections import OrderedDict
from contextlib import asynccontextmanager
from time import monotonic
import psycopg
from psycopg_pool import AsyncConnectionPool, PoolTimeout, TooManyRequests
from starlette.applications import Starlette
from starlette.responses import JSONResponse
from starlette.routing import Route
from world import normalize, search_world
from common import clean, connection, grams

PAGE = 24
pool = AsyncConnectionPool(kwargs={**connection(), "autocommit": True, "prepare_threshold": None},
                           min_size=1, max_size=4, timeout=0.4, max_waiting=12, open=False)
cache = OrderedDict()
pending = {}

@asynccontextmanager
async def lifespan(app):
    async with pool:
        async with pool.connection() as db:
            app.state.total = (await (await db.execute("SELECT count(*) FROM lexicon.words")).fetchone())[0]
            app.state.totals = dict(await (await db.execute("SELECT lang,count(*) FROM lexicon.world_entries GROUP BY lang")).fetchall())
            app.state.totals['zh']=app.state.total
        yield

SHORT = """
SELECT w.id,w.z,w.t,w.p,w.v,h.code/1000000,cardinality(s.hits)
FROM lexicon.short s
CROSS JOIN LATERAL unnest(s.hits[%s:%s]) h(code)
JOIN lexicon.words w ON w.id=h.code%%1000000
WHERE s.term=%s ORDER BY h.code"""
LONG = """
SELECT id,z,t,p,v,
  CASE WHEN %(key)s=ANY(fields[1:2]) THEN 0 WHEN %(key)s=ANY(fields) THEN 1
       WHEN EXISTS (SELECT FROM unnest(fields) f WHERE starts_with(f,%(key)s)) THEN 2
       ELSE 3 END AS rank, count(*) OVER()
FROM lexicon.words WHERE tokens @> %(grams)s::text[]
AND EXISTS (SELECT FROM unnest(fields) f WHERE strpos(f,%(key)s)>0)
ORDER BY rank,id LIMIT 24 OFFSET %(offset)s"""

async def lookup(lang,key, offset, total):
    async with pool.connection() as db:
        if lang!='zh':
            return await search_world(db,lang,key,offset,total)
        if not key:
            cur = await db.execute("SELECT id,z,t,p,v,3,%s FROM lexicon.words WHERE id>%s ORDER BY id LIMIT 24",
                                   (total,offset))
        elif len(key)<=5:
            cur = await db.execute(SHORT,(offset+1,offset+PAGE,key))
        if len(key)>5 or (len(key)>2 and not cur.rowcount):
            cur = await db.execute(LONG,dict(key=key,grams=list(grams(key,3)),offset=offset))
        rows = await cur.fetchall()
    return dict(total=total,count=rows[0][-1] if rows else 0,
                items=[dict(i=-i,rank=r,w=dict(z=z,t=t,p=p,v=v)) for i,z,t,p,v,r,_ in rows])

async def search(request):
    q = request.query_params.get("q","")
    page = request.query_params.get("page","0")
    if len(q)>100 or not page.isascii() or not page.isdecimal() or len(page)>4 or "\x00" in q:
        return JSONResponse({"error":"invalid query"},400)
    lang=request.query_params.get('lang','zh')
    total=request.app.state.totals.get(lang)
    if not total:return JSONResponse({"error":"invalid language"},400)
    key = (lang,clean(q) if lang=='zh' else normalize(q),int(page)*PAGE)
    if key[2]>=total:
        return JSONResponse({"error":"invalid page"},400)
    hit = cache.get(key)
    if hit and monotonic()-hit[0]<600:
        cache.move_to_end(key)
        result = hit[1]
    else:
        if key not in pending:
            pending[key] = asyncio.create_task(lookup(*key,total))
        task = pending[key]
        try:
            result = await asyncio.shield(task)
            cache[key] = (monotonic(),result)
            if len(cache)>512:
                cache.popitem(last=False)
        except (psycopg.Error, PoolTimeout, TooManyRequests):
            return JSONResponse({"error":"busy"},503,headers={"Retry-After":"2"})
        finally:
            if task.done() and pending.get(key) is task:
                del pending[key]
    return JSONResponse(result,headers={"Cache-Control":"private, max-age=300"})

async def health(request):
    return JSONResponse({"entries":request.app.state.totals})

app = Starlette(routes=[Route("/search",search),Route("/health",health)], lifespan=lifespan)
