import sys,numpy as np
from PIL import Image
L=lambda f:np.asarray(Image.open(f).convert('RGB')).astype(int)
def d(a,b):
  m=np.abs(L(a)-L(b)).max(2)>24; m[:,300:]=False      # right of x 300 stands the screen that changes its picture every 8 s
  return f'{100*m[:,:300].mean():.2f}%'
dirs=sys.argv[1:];S=['first-6','first-30','first-120','first-240','second-120']
for x in dirs: print(x.split('/')[-1],'against its own picture at 240 frames:',{s:d(f'{x}/{s}.png',f'{x}/first-240.png') for s in S})
for i in range(len(dirs)):
  for j in range(i+1,len(dirs)): print(dirs[i].split('/')[-1],'against',dirs[j].split('/')[-1],{s:d(f'{dirs[i]}/{s}.png',f'{dirs[j]}/{s}.png') for s in S})
