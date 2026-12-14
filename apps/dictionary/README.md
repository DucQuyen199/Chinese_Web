# PostgreSQL dictionary for learn.featide.online

The production proxy serves GET /api/v1/dictionary?q=...&page=0 with 24 entries per page.
The Learn compose overlay requires DICT_PASSWORD in .env.production. Generate a separate
random password for this role and keep it out of version control. DB_PASSWORD is only
passed to the offline dictionary import job and the existing database and application.

Run from the repository root in PowerShell with PostgreSQL already healthy.

```powershell
$stack = @('compose','--env-file','.env.production','-f','docker-compose.yml','-f','docker-compose.production.yml','-f','compose.learn.yml')
docker @stack run --rm --no-deps --build dictionary-import
if ($LASTEXITCODE) { throw 'Dictionary import failed' }
docker @stack run --rm --no-deps --build dictionary-import python world.py
if ($LASTEXITCODE) { throw 'World import failed' }
docker @stack up -d --no-deps --build --wait dictionary
docker @stack exec proxy nginx -t
if ($LASTEXITCODE) { throw 'Invalid proxy configuration' }
docker @stack exec proxy nginx -s reload
Invoke-RestMethod 'http://127.0.0.1/api/v1/dictionary?q=ren%20gong%20zhi%20neng&page=0'
```

Import only on initial installation or snapshot changes. The importer validates the
122597-row snapshot, builds replacement tables and swaps them inside a transaction.
Update the expected row count in ingest.py when changing the snapshot. Restart the
dictionary service after reimport to clear its cache and refresh the total count.
Source data is CVDICT by Phong Phan, derived from CC-CEDICT, under CC BY-SA 4.0.
See https://github.com/ph0ngp/CVDICT and https://creativecommons.org/licenses/by-sa/4.0/.

The service allows four PostgreSQL connections, 12 queued requests and 600 ms per
statement. Its 512-entry cache lasts ten minutes. The proxy limits this route to
60 requests/s overall and 6 per client with burst allowance. Only trust the
CF-Connecting-IP header behind the Cloudflare tunnel with the local proxy bound
to loopback. Check 429 and 503 responses and database latency before raising limits.

## English, Japanese and Korean dictionaries

The files in data/ are gzip-compressed JSON Lines. Import the Chinese schema first on a fresh installation. Rebuild only the language tables with the world.py command above. Use lang=en, lang=ja, lang=ko or lang=zh on GET /api/v1/dictionary. Results contain up to 24 items per page. Prefix searches use an indexed candidate limit of 3,000, so refine broad queries. Counts represent entries, including homonyms.

To rebuild the snapshots use Python 3.11, pykakasi 2.3.0 and korean-romanizer 0.28.0. Run python prepare_world.py INPUT_DIRECTORY data with these inputs.

- vi.gz from [Kaikki Vietnamese Wiktionary](https://kaikki.org/viwiktionary/rawdata.html), Wiktionary contributors via Wiktextract, CC BY-SA 4.0.
- kr.zip from [Lyroxide KRDICT VI 261203, no examples](https://github.com/Lyroxide/yomitan-ko-dic/releases/tag/2.0.0), National Institute of Korean Language, CC BY-SA 2.0 KR.
- jm.zip from [JMdict English JSON](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261208010459), Electronic Dictionary Research and Development Group, CC BY-SA 4.0.

The transformation extracts definitions, adds readings where possible and builds a lookup index. The original license for each source applies to its transformed entries. Machine translations of English glosses are generated on demand, separately from the source data.