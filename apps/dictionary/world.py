import re,unicodedata as ud
import gzip,json
from pathlib import Path
import psycopg
from common import connection

def normalize(s):
    s=ud.normalize('NFKC',s).lower().replace('đ','d')
    # Preserve dakuten, Hangul and punctuation in the dictionary headword.
    return ' '.join(''.join(c for c in ud.normalize('NFD',s) if not '\u0300'<=c<='\u036f').split())

def ingest():
    with psycopg.connect(**connection("hanlearn","ADMIN_PASSWORD")) as db:
        db.execute("SET LOCAL lock_timeout='4s'")
        db.execute("SET LOCAL maintenance_work_mem='64MB'")
        db.execute("CREATE TABLE lexicon.world_new(id int PRIMARY KEY,lang text,entry jsonb)")
        db.execute("CREATE TABLE lexicon.idx_new(lang text,term text COLLATE \"C\",priority smallint,id int)")
        index=0
        for lang in ['en','ko','ja']:
            path=Path('/data/world')/(lang+'.jsonl.gz')
            start=index
            with db.cursor().copy('COPY lexicon.world_new FROM STDIN') as cp:
                for index,line in enumerate(gzip.open(path,'rt'),start+1):
                    cp.write_row((index,lang,line.strip()))
            if index-start<3000:raise ValueError(lang)
            with db.cursor().copy('COPY lexicon.idx_new FROM STDIN') as cp:
                for i,line in enumerate(gzip.open(path,'rt'),start+1):
                    e=json.loads(line)
                    fields=[e['word'],e['reading'],e['roman'],*e['aliases']]
                    terms={}
                    for n,f in enumerate(fields):
                        term=normalize(f)
                        if term:terms.setdefault(term,min(n,1))
                    for gloss in re.split(r'[,;·]',e['meaning'])[:8]:
                        term=normalize(re.sub(r'^\([^)]*\)\s*','',gloss.strip()).strip(' .!?'))
                        if term and len(term)<90:terms.setdefault(term,2)
                    for t,rank in terms.items():
                        if len(t)<300:cp.write_row((lang,t,rank,i))
            print(lang,index-start,flush=True)
        db.execute('CREATE INDEX ON lexicon.idx_new(lang,term,priority,id)')
        db.execute('CREATE INDEX ON lexicon.world_new(lang,id)')
        for table in ('world_new','idx_new'):
            db.execute('ANALYZE lexicon.'+table)
        db.execute('DROP TABLE IF EXISTS lexicon.world_entries,lexicon.world_terms')
        db.execute('ALTER TABLE lexicon.world_new RENAME TO world_entries')
        db.execute('ALTER TABLE lexicon.idx_new RENAME TO world_terms')
        db.execute('GRANT SELECT ON lexicon.world_entries,lexicon.world_terms TO dictionary_reader')

async def search_world(db,lang,key,offset,total):
    if key:
        cur=await db.execute("""
        WITH subset AS MATERIALIZED (
          SELECT term,priority,id FROM lexicon.world_terms
          WHERE lang=%s AND term LIKE %s ESCAPE '!'
          ORDER BY term,priority,id LIMIT 3000
        ), hits AS (
           SELECT id,min(priority+CASE WHEN term=%s THEN 0 ELSE 3 END) AS score
           FROM subset GROUP BY id ORDER BY score,id LIMIT 25 OFFSET %s
        )
        SELECT e.id,e.entry FROM hits h JOIN lexicon.world_entries e ON e.id=h.id
        ORDER BY h.score,h.id""",(lang,key.replace('!','!!').replace('%','!%').replace('_','!_')+'%',key,offset))
    else:
        cur=await db.execute("SELECT id,entry FROM lexicon.world_entries WHERE lang=%s ORDER BY id LIMIT 25 OFFSET %s",(lang,offset))
    rows=await cur.fetchall()
    return dict(total=total,more=len(rows)>24,items=[dict(id=i,**e) for i,e in rows[:24]])

if __name__=='__main__':ingest()
