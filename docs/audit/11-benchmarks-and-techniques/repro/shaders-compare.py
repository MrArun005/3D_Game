# python3 -I shaders-compare.py <folder> <before> <after>: share of pixels that differ by more than 8 and more than 24 of 255, and where
import sys, os; from PIL import Image, ImageChops
d, a, b = sys.argv[1:4]
for f in sorted(os.listdir(d)):
    if not (f.startswith(a + '-') and f.endswith('.png')): continue
    g = b + f[len(a):]
    if not os.path.exists(d + '/' + g): continue
    x, y = [Image.open(d + '/' + n).convert('RGB') for n in (f, g)]
    m = ImageChops.difference(x, y); r, gg, bb = m.split(); m = ImageChops.lighter(ImageChops.lighter(r, gg), bb); h = m.histogram(); n = sum(h)
    print(f[len(a)+1:-4].ljust(24), 'over 8: %.3f%%' % (sum(h[9:]) / n * 100), 'over 24: %.3f%%' % (sum(h[25:]) / n * 100), 'worst', max(i for i, c in enumerate(h) if c), m.point(lambda v: 255 if v > 24 else 0).getbbox())
