"""Two starting numbers read from the pictures (software renderer; shape and brightness, not speed).
Needs Pillow, numpy and ffmpeg. Run: python3 measure-picture.py EMPTY_FOLDER_FOR_FRAMES"""
import glob, os, shutil, subprocess, sys
import numpy as np
from PIL import Image
here, tmp = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]
ff = shutil.which('ffmpeg') or __import__('imageio_ffmpeg').get_ffmpeg_exe()
subprocess.run([ff, '-v', 'error', '-y', '-i', f'{here}/films/shooting.mp4', '-vf', 'scale=960:-1', f'{tmp}/%04d.png'], check=True)
last, rows, white = None, [], []
for i, f in enumerate(sorted(glob.glob(f'{tmp}/*.png')), 1):
    a = np.asarray(Image.open(f).convert('RGB')).astype(int)
    if last is not None: rows.append(((a - last).min(2) >= 60).mean() * 100)      # at least 60 of 255 brighter in red, green and blue than the frame before
    if last is not None: white.append((a.min(2) > 200).mean() * 100)
    last = a
shots = [r for r in rows if r > 2]
print(f'shots {len(shots)}, share of the picture lit up: {min(shots):.1f} to {max(shots):.1f}%; largest change in any other frame {max(r for r in rows if r <= 2):.1f}%')
hit = [w for w, r in zip(white, rows) if r > 2]
print(f'white (over 200 of 255 in all three) in those frames: {min(hit):.1f} to {max(hit):.1f}%; middle value of all frames {np.median(white):.1f}%')
a = np.asarray(Image.open(f'{here}/stills/car-wheel.jpg').convert('L')).astype(float); y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]
q = ((x - 831) / 157) ** 2 + ((y - 636) / 218) ** 2                                # ellipse of the rim in that still
m = (q > 1.16 ** 2) & (q < 1.32 ** 2) & (y > 600) & (y < 880) & (x > 640)          # ring of tyre outside the rim, clear of the wheel house
print(f'tyre: mean {a[m].mean():.1f}, spread {a[m].std():.1f} of 255')
