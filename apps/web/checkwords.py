import json
for n in (5,6):
    wordset={a['simplified'] for a in json.load(open(f'/source/wordlists/exclusive/old/{n}.json'))}
    print('HSK',n,len(wordset))
    keep=set()
    for i,line in enumerate(open('seed.txt')):
        if i//15!=n-5:continue
        good=[x for x in line.split() if x in wordset and x not in keep]
        keep.update(good)
        print(i,' '.join(good), 'bad',' '.join(x for x in line.split() if x not in wordset or x not in good))
    print('pool',' '.join(sorted([x for x in wordset-keep if len(x)>=2]))[:900])