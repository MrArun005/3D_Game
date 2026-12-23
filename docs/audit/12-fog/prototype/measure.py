"""What the pictures say, as numbers (software renderer; drawn at 1920x1080, harbour and mountain at 3840x2160, all reduced to 1280x720; python3 measure.py <folder of shots.mjs>).
change: mean difference to `none`, 0-255.  neon: of the 2 % most coloured pixels of `none`, how much colour (max - min channel) is left, %.
black: 5th percentile of brightness.  spread: 95th minus 5th.  step: how much a 10 cm step sideways changes the picture, as a share of `none`'s own change, %.
still: the same option drawn twice with nothing moving (grain and dither only)."""
import sys, os, numpy as np
from PIL import Image
d = sys.argv[1]; names = 'none fog height scatter tables tablesky froxel cones cards shafts march mix'.split()
def pic(s, n, x=''):
    p = f'{d}/{s}-{n}{x}.png'
    return np.asarray(Image.open(p).convert('RGB').resize((1280, 720), Image.BOX)).astype(float) if os.path.exists(p) else None
for s in 'noon sunset night rain harbour mountain'.split():
    z = pic(s, 'none')
    if z is None: continue
    chroma = lambda p: p.max(2) - p.min(2); mask = chroma(z) >= np.percentile(chroma(z), 98); zs = None
    for n in names:
        p = pic(s, n)
        if p is None: continue
        g = p @ [.2126, .7152, .0722]; a, m = pic(s, n, '.again'), pic(s, n, '.moved'); move = None if m is None else np.abs(m - p).mean()
        if n == 'none': zs = move
        print(f'{s:9}{n:9} change {np.abs(p - z).mean():5.1f}  neon {100 * chroma(p)[mask].mean() / chroma(z)[mask].mean():5.0f}%  black {np.percentile(g, 5):4.0f}  spread {np.percentile(g, 95) - np.percentile(g, 5):4.0f}' + ('' if move is None else f'  step {100 * move / zs:4.0f}%  still {np.abs(a - p).mean():.2f}'))
