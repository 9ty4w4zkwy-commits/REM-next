import json,re,math
from pathlib import Path
from bisect import bisect_left
p=Path('content/books/catalog.json')
c=json.loads(p.read_text())
b=next(b for b in c['books'] if b['id']=='delitto-e-castigo')
seasons={}
previous=[]
stats=[]
for ch in b['chapters']:
    stem=ch['id']
    text=(p.parent/b['id']/ch['file']).read_bytes().decode('utf-8')
    # Convert Python character indices to browser UTF-16 offsets.
    offsets=[0]
    for char in text: offsets.append(offsets[-1]+(2 if ord(char)>65535 else 1))
    m=json.loads(Path(f'audio/{b["id"]}/{stem}.words.json').read_text())
    w=m['words']; duration=m['duration']
    assert m['chapter']==stem and m['coverage']>=.55 and w and w[-1]['offset']<offsets[-1]
    wo=[x['offset'] for x in w]
    candidates=[]
    for match in re.finditer(r'\n\s*\n|[.!?…][»”"’]?\s+',text):
        i=match.end()
        if i>=len(text): continue
        j=bisect_left(wo,offsets[i])
        if j<len(w): candidates.append((i,w[j]['start'],0 if '\n\n' in match.group() else 8))
    count=max(1,round(duration/210))
    edges=[(0,0)]
    for j in range(1,count):
        target=duration*j/count
        opts=[x for x in candidates if x[0]>edges[-1][0] and x[1]>edges[-1][1]+90 and x[1]<duration-90]
        assert opts,stem
        x=min(opts,key=lambda x:abs(x[1]-target)+x[2])
        edges.append(x[:2])
    edges.append((len(text),duration))
    n=ch['part']+1
    season=seasons.setdefault(n,{'number':n,'title':ch['title'].split(' · ')[0],'episodes':[]})
    previous.append({'id':stem,'chapterId':stem,'start':0,'end':offsets[-1]})
    for j,(a,z) in enumerate(zip(edges,edges[1:]),1):
        start,t=a;end,u=z
        sec=round(u-t)
        assert end>start and sec>0
        excerpt=text[start:end].strip().lstrip('«»“”"—– ')
        opening=' '.join(excerpt.split()[:8]).rstrip(',:;.!?…»”')
        title=opening+('…' if len(excerpt.split())>8 else '')
        season['episodes'].append(dict(id=f'{stem}-micro-{j:02}',chapterId=stem,start=offsets[start],end=offsets[end],seconds=sec,minutes=max(1,round(sec/60)),title=title))
        stats.append(sec)
b['seasons']=list(seasons.values())
b['previousEpisodes']=previous
p.write_text(json.dumps(c,ensure_ascii=False,indent=2)+'\n')
print(f'{len(stats)} episodes; {sum(180<=s<=240 for s in stats)} within 3-4 min; range {min(stats)}-{max(stats)} seconds')
