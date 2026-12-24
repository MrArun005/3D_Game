import json,re
raw=open('tasks.json').read(); ind=len(raw.split('\n')[1])-len(raw.split('\n')[1].lstrip()); T=json.loads(raw); t={x['id']:x for x in T}
def rep(l,start,new):
    i=[k for k,a in enumerate(l) if a.startswith(start)]; assert len(i)==1,(start,l); l[i[0]:i[0]+1]=new
v=t['V10']; i=v['do'].index(' **The houses do not move')
v['do']=v['do'][:i]+' Version B of `WIDTHS.md` (`audit/2-little-tokyo`): **the houses do not move**, 0 of 848; the northern half stays 26.6 m from wall to wall and the pavements grow from 4.7 and 3.7 m to 7.8 and 6.8 m. **Nobody parks at the kerb of this street.** From the kerb: 0 to 1.5 m rails, bicycles, small trees, lamps; 1.5 to 4.2 m free for walking; from there to the wall goods, stools and tables that belong to the shop behind them. Houses moved forward (20.4 m, 76 houses change) would be its own step.'
rep(v['accept'],'At least 0.6 m',['No car parks at the kerb of the trial street (8 do today); a bus always has 0.6 m or more to anything that stands. With parking left there, a bus would overlap a parked car by 36 cm (worked out from widths, not driven). Bays cut 2.2 m into the pavement are a later step, if the street feels empty.','Nothing stands in front of a door or lane mouth, and nothing between 1.5 and 4.2 m from the kerb. No house changes.','At most 2 draws and 30,000 triangles more.'])
rep(v['accept'],'The kerb moves',['The kerb moves and the pavement gets wider; tarmac is not painted over.'])
v['see'].append('The same three views, 15:30 and 22:00, of today, of the trial and of the scratch copy with the houses moved forward, side by side for Arun.')
rep(v['play'],'**Collisions:**',['**Collisions:** robot over every metre of the changed street, nothing new stuck; no parked car left in the road.'])
t['V09']['do']+=' Idea from session 2 for 309: a small pay car park, which also brings back the 8 parked cars the trial street loses.'
v=t['V00']; rep(v['accept'],'The gap between',['The gap between passing and parked vehicles on the trial street, by kind of vehicle.'])
open('tasks.json','w').write(json.dumps(T,indent=ind,ensure_ascii=False)+'\n')
p=open('plan.mjs').read()
i=p.index('**D7** widths'); j=p.index('**D8**'); p=p[:i]+'**D7** may we try one street: 12 m of road, no parked cars at the kerb, the houses where they are, and the wider pavements used for goods, tables, trees and bicycles? All other streets keep their width until Arun has driven it. '+p[j:]
def r(a,b,n=1):
    global p
    assert p.count(a)==n,(a,p.count(a)); p=p.replace(a,b)
r('12 m in place of 18 m, wider pavements','12 m of road for 18 m, wider pavements in use, no parked cars')
r('| 18 m | 12 m |\n','| 18 m | perhaps 12 m; parking settled first |\n',5)
r('(92be449)','and WIDTHS.md (a74ee84)')
open('plan.mjs','w').write(p)
