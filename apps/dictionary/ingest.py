"""Transactional import of the CVDICT snapshot. No changes to course tables."""
import json, os, unicodedata
from collections import defaultdict, Counter
from array import array
import psycopg
from psycopg import sql
from common import clean, grams, connection

rows = json.load(open("/data/cvdict.json"))
if len(rows) != 122597:
    raise ValueError("Unexpected snapshot size")
# Materialize frequent longer searches without building a full suffix index.
frequent = set()
for n in (3,4,5):
    freq = Counter()
    for z,t,p,v in rows:
        freq.update(grams(clean(p),n) | grams(clean(v),n))
    frequent.update(k for k,c in freq.items() if c>=1500)
    del freq
short = defaultdict(lambda: array("i"))
with psycopg.connect(**connection("hanlearn","ADMIN_PASSWORD")) as db:
    db.execute("SET LOCAL lock_timeout='3s'")
    db.execute("SET LOCAL maintenance_work_mem='64MB'")
    if not db.execute("SELECT 1 FROM pg_roles WHERE rolname='dictionary_reader'").fetchone():
        db.execute("CREATE ROLE dictionary_reader LOGIN CONNECTION LIMIT 5")
    db.execute(sql.SQL("ALTER ROLE dictionary_reader PASSWORD {}").format(sql.Literal(os.environ["PGPASSWORD"])))
    db.execute("ALTER ROLE dictionary_reader SET statement_timeout='600ms'")
    db.execute("ALTER ROLE dictionary_reader SET default_transaction_read_only=on")
    db.execute("CREATE SCHEMA IF NOT EXISTS lexicon")
    db.execute("""CREATE TABLE lexicon.next_words(
        id int PRIMARY KEY,z text,t text,p text,v text,fields text[],tokens text[])""")
    with db.cursor().copy("COPY lexicon.next_words FROM STDIN") as cp:
        for i,(z,t,p,v) in enumerate(rows,1):
            fields = list(map(clean,(z,t,p,v)))
            fields.append(clean(unicodedata.normalize('NFD',p.lower()).replace('u\u0308','v')))
            fields.extend(clean(part.split("(")[0]) for part in v.split(" · ")[:5])
            keys = set(fields)
            tokens = set().union(*(grams(f,3) for f in keys))
            cp.write_row((i,z,t,p,v,fields,list(tokens)))
            terms = set().union(*(grams(f,n) for f in keys for n in (1,2)))
            terms.update(tokens & frequent)
            for f in keys:
                for n in (4,5):
                    terms.update(grams(f,n) & frequent)
            terms.discard("")
            for key in terms:
                rank = 0 if key in fields[:2] else 1 if key in keys else 2 if any(f.startswith(key) for f in keys) else 3
                short[key].append(rank*1000000+i)
    db.execute("CREATE INDEX ON lexicon.next_words USING gin(tokens) WITH (fastupdate=off)")
    db.execute("CREATE TABLE lexicon.next_short(term text PRIMARY KEY,hits int[])")
    with db.cursor().copy("COPY lexicon.next_short FROM STDIN") as cp:
        for key,hits in short.items():
            cp.write_row((key,sorted(hits)))
    db.execute("ANALYZE lexicon.next_words")
    db.execute("ANALYZE lexicon.next_short")
    db.execute("DROP TABLE IF EXISTS lexicon.words,lexicon.short")
    db.execute("ALTER TABLE lexicon.next_words RENAME TO words")
    db.execute("ALTER TABLE lexicon.next_short RENAME TO short")
    db.execute("GRANT USAGE ON SCHEMA lexicon TO dictionary_reader")
    db.execute("GRANT SELECT ON lexicon.words,lexicon.short TO dictionary_reader")
print(len(rows), "words,",len(short),"short queries")
