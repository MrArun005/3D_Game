"""Price the files of first-load.cjs with what the live site sends: python3 price-load.py run.json <dist> prices.json
HEAD requests only, gzip accepted as a browser does; a file the live site answers with another size than the build is reported."""
import json,sys,subprocess,os,concurrent.futures as cf,gzip
from collections import defaultdict
run,dist,store=sys.argv[1:4];U='https://mrarun005.github.io/nightfall-drive/'
P=json.load(open(store)) if os.path.exists(store) else {}
log=[r for r in json.load(open(run))['log'] if not r.get('miss')]
def head(n):
  o=subprocess.run(['curl','-sI','--retry','3','-H','accept-encoding: gzip','-w','%{http_code}','-o','/dev/stdout',U+n],capture_output=True,text=True).stdout.lower()
  L=[l.split(':')[1].strip() for l in o.splitlines() if l.startswith('content-length')];return n,{'live':int(L[-1]) if L and o.rstrip().endswith('200') else None,'gzip':'content-encoding: gzip' in o}
with cf.ThreadPoolExecutor(8) as ex:
  for n,v in ex.map(head,sorted({r['n'] for r in log}-set(P))): P[n]=v
json.dump(P,open(store,'w'))
seen=set();by=defaultdict(lambda:[0,0,0,0]);ph=defaultdict(lambda:[0,0,0]);miss=[]
TEXT=('html','js','css','json','webmanifest','wasm','txt','mtl','obj')
for r in log:
  n=r['n']
  if (r['phase'].split(':')[0]=='second')or n in seen: continue
  seen.add(n);f=f'{dist}/{n}';live=P[n]['live']
  gz=len(gzip.compress(open(f,'rb').read(),6)) if live is None else live
  if live is None: miss.append(n)
  s8=len(gzip.compress(open(f,'rb').read(),6)) if n.endswith(TEXT) else r['raw']
  e=n.split('.')[-1] if not n.startswith('city/') else 'city';b=by[e];b[0]+=1;b[1]+=r['raw'];b[2]+=s8;b[3]+=gz
  q=ph[r['phase']];q[0]+=1;q[1]+=s8;q[2]+=gz
print('type: files, raw, gzip on text only (slice 8), as the live site sends it, MB')
for k,v in sorted(by.items(),key=lambda x:-x[1][3]): print(f'  {k:12}{v[0]:4}'+''.join(f'{x/1e6:8.2f}' for x in v[1:]))
print('  all         ',sum(v[0] for v in by.values()),*[f'{sum(v[i] for v in by.values())/1e6:.2f}' for i in (1,2,3)])
for k,v in ph.items(): print('  phase',k,v[0],f'{v[1]/1e6:.2f} {v[2]/1e6:.2f}')
print('not on the live site (own gzip used):',len(miss),miss[:5])
