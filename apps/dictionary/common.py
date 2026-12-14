import unicodedata as ud
import os

def clean(s):
    s = ud.normalize("NFD", s.lower().replace("đ", "d").replace("u:", "u"))
    return "".join(c for c in s if not c.isspace() and ud.category(c) != "Mn")

def grams(s, n):
    return {s[i:i+n] for i in range(len(s)-n+1)}

def connection(user="dictionary_reader", password="PGPASSWORD"):
    return dict(host="postgres", dbname="hanlearn", user=user,
                password=os.environ[password], connect_timeout=3)
