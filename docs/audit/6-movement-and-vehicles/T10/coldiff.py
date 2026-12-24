import json,collections
a,b=[json.load(open(f't10/col-{t}.json')) for t in('lb1','lb2')]
near=lambda q,l:any(abs(q['x']-r['x'])<.3 and abs(q['z']-r['z'])<.3 for r in l)
g=[q for q in a['cols'] if not near(q,b['cols'])];n=[q for q in b['cols'] if not near(q,a['cols'])]
print('gone',len(g),'new',len(n));
for q in n:print(' + %d,%d y%.1f solid %s road %s gap %.1f race %s'%(q['x'],q['z'],q['y'],q['solid'],q['road'],q['gap'],q['race']))
print(' - '+' | '.join('%d,%d %s%s'%(q['x'],q['z'],'solid' if q['solid'] else 'bare','/road' if q['road'] else '') for q in g))
for q in b['cols']:
  if not q['solid'] or q['gap']>1.4:print(' ? after %d,%d y%.1f solid %s road %s gap %.1f'%(q['x'],q['z'],q['y'],q['solid'],q['road'],q['gap']))
for k in('kit','solids'):
  A,B=collections.Counter(a[k]),collections.Counter(b[k]);G,N=A-B,B-A;print(k,len(a[k]),len(b[k]),'gone',sum(G.values()),'new',sum(N.values()));print('  -',list(G)[:30]);print('  +',list(N)[:60])
