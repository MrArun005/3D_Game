"""Bake the Kesar skyline from Mapzen Terrarium zoom 12 tiles.
Run from repo root with a directory of X-Y.png tiles as the only argument.
Source https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/X/Y.png
"""
import sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter as blur
from PIL import Image

out = Path('public/terrain')
out.mkdir(exist_ok=True)
def tile(x,y):
    data=np.asarray(Image.open(Path(sys.argv[1])/f'{x}-{y}.png'),dtype='f')
    return data[:,:,0]*256+data[:,:,1]+data[:,:,2]/256-32768

h=np.block([[tile(x,y) for x in range(3033,3041)] for y in range(1715,1719)])
print(h.min(),h.max(),np.unravel_index(h.argmax(),h.shape))
clamp=lambda a:np.clip(a,0,1)
z,x=np.indices(h.shape,dtype='f')
# Compress distances for a view from the pass. Sink the edge below the hill.
edge=clamp((1023-z)/175)
edge=edge**2*(3-2*edge)
base=clamp((550-abs(x-1024)*4)/270)*245-12
relief=np.maximum(0,h-3990)*.216+(h-blur(h,7))*0.047
height=base*(1-edge)+relief*edge
height[np.ix_(np.round(np.linspace(0,1023,257)).astype(int),np.round(np.linspace(0,2047,513)).astype(int))].astype('<f4').tofile(out/'khumbu.bin')
rng=np.random.default_rng(332)
grain=rng.normal(size=h.shape).astype('f')
dz,dx=np.gradient(h+grain*3,34)
slope=np.hypot(dz,dx)
light=clamp((.73+dx*.72-dz*.42)/np.hypot(1,slope))
ridge=np.clip((h-blur(h,13))/220,-1,1)
snow=clamp((h-5060)/590-slope*1.35+.16*grain-.5*ridge)
forest=clamp((5200-h)/650-slope*.3)
rock=np.array([95,93,94])+forest[:,:,None]*[ -40,-19,-36]
rgb=rock+(np.array([247,248,251])-rock)*snow[:,:,None]
rgb*=np.clip(.48+.59*light+.19*ridge+.045*grain,.21,1.08)[:,:,None]
rgb+=((1-light)*.9)[:,:,None]*[0,15,37]
rgb+=(np.array([161,192,222])-rgb)*(.05+.25*(1-z/1024))[:,:,None]
Image.fromarray(np.clip(rgb,0,255).astype('uint8')).save(out/'khumbu.webp',quality=92)
