# Licence records inside every tracked GLB, and AI records inside every tracked picture. Run from the repository root.
import subprocess, struct, json, re
for f in subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0'):
    if f.startswith('docs/audit') or not re.search(r'\.(glb|jpe?g|png|webp)$', f): continue
    b = open(f, 'rb').read()
    if f.endswith('.glb'):
        n = struct.unpack('<I', b[12:16])[0]; x = json.loads(b[20:20 + n]).get('asset', {})
        if x.get('extras') or x.get('copyright'): print(f, len(b), x.get('copyright'), json.dumps(x.get('extras')))
        if b'Wolf3D' in b[20:20 + n]: print(f, len(b), 'Ready Player Me names (Wolf3D)', 'newbalance' if b'newbalance' in b[20:20 + n] else '')
    elif b'c2pa' in b: print(f, 'C2PA:', [k.decode() for k in (b'Grok', b'Google Generative AI', b'trainedAlgorithmicMedia') if k in b])
