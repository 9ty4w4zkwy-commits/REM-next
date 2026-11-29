import json
from pathlib import Path
from bisect import bisect_left
p=Path('content/books/catalog.json')
c=json.loads(p.read_text())
for b in c['books']:
    if b['id'] not in ('montecristo','giro-del-mondo','la-bella-estate','jekyll-hyde','delitto-e-castigo'): continue
    count=0
    for s in b.get('seasons',[]):
        for e in s['episodes']:
            if not isinstance(e.get('start'),int) or not isinstance(e.get('end'),int): continue
            f=Path('audio')/b['id']/(e['chapterId']+'.words.json')
            if not f.exists(): continue
            m=json.loads(f.read_text())
            w=m['words']
            if m.get('chapter')!=e['chapterId'] or m.get('coverage',0)<.55 or not w: continue
            offsets=[x['offset'] for x in w]
            a=bisect_left(offsets,e['start'])
            z=bisect_left(offsets,e['end'])
            if a>=len(w) or z<=a: continue
            start=0 if e['start']==0 else w[a]['start']
            end=w[z]['start'] if z<len(w) else m['duration']
            if end<=start: continue
            e['seconds']=round(end-start)
            e['minutes']=max(1,round((end-start)/60))
            count+=1
    print(b['id'],count)
p.write_text(json.dumps(c,ensure_ascii=False,indent=2)+'\n')
