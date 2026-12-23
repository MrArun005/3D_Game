import os,json,re,mimetypes
S='/tmp/claude-0/s/754088190564/scratchpad'; D=S+'/wt-fix/dist'; O=S+'/pv2'
real=re.compile(r'^(assets/.*\.(js|css|woff2)|boot/|fonts/|index\.html)'); skip=re.compile(r'^(textures/ultra/|sw\.js|offline\.json|_headers|manifest|share/|icons/)')
files=sorted(os.path.relpath(os.path.join(r,f),D) for r,_,fs in os.walk(D) for f in fs)
def noeval(s):
    x='let[args,invokerFnBody]=createJsInvoker(argTypes,isClassMethodFunc,returns,isAsync);args.push(invokerFnBody);var invokerFn=newFunc(Function,args)(...closureArgs);'
    y='''var invokerFn=function(...a){if(a.length!==argCount-2)throwBindingError("function "+humanName+" called with "+a.length+" arguments, expected "+(argCount-2));var d=needsDestructorStack?[]:null,w=[];if(isClassMethodFunc)w.push(argTypes[1]["toWireType"](d,this));for(var i=0;i<argCount-2;++i)w.push(argTypes[i+2]["toWireType"](d,a[i]));var rv=cppInvokerFunc(cppTargetFunc,...w);if(d)runDestructors(d);else for(var i=isClassMethodFunc?1:2;i<argCount;++i)if(argTypes[i].destructorFunction!==null)argTypes[i].destructorFunction(w[i-(isClassMethodFunc?1:2)]);if(returns)return argTypes[0]["fromWireType"](rv)};'''
    assert s.count(x)==1; s=s.replace(x,y)
    x='var invokerFunction=newFunc(Function,params)(...args);'; y='''var invokerFunction=function(obj,func,ref,at){var o=0,v=[];for(var i=0;i<argCount;++i){v.push(types[i].readValueFromPointer(at+o));o+=types[i]["argPackAdvance"]}var rv=kind===1?new func(...v):func.call(kind===0?obj:v.shift(),...v);if(!retType.isVoid)return emval_returnValue(retType,ref,rv)};'''
    assert s.count(x)==1; return s.replace(x,y)
idx={}; packs=[]; cur=None; out=[]; MAX=24<<20
def grp(p): return 'a' if not p.startswith(('models/','textures/','city/')) else p.split('/')[0]
todo=[p for p in files if not skip.match(p) and not real.match(p)]
import shutil
pics=[p for p in todo if p.endswith(('.png','.jpg','.webp'))]; todo=[p for p in todo if p not in set(pics)]      # pictures go as pictures: the host wants to see what they are
for n,p in enumerate(pics): q=f'i/{n}.'+p.split('.')[-1]; idx[p]=q; out.append(q); shutil.copy(f'{D}/{p}',f'{O}/{q}')
for g in sorted(set(map(grp,todo))):
    buf=bytearray()
    def flush():
        global buf
    for p in [x for x in todo if grp(x)==g]:
        b=open(f'{D}/{p}','rb').read()
        if p=='basis/basis_transcoder.js': b=noeval(b.decode()).encode()
        if len(buf)+len(b)>MAX: packs.append(bytes(buf)); buf=bytearray()
        idx[p]=[len(packs),len(buf),len(b)]; buf+=b
        while len(buf)%4: buf.append(0)
    packs.append(bytes(buf))
for i,b in enumerate(packs): open(f'{O}/pack{i}.bin','wb').write(b); out.append(f'pack{i}.bin')
import shutil
for p in files:
    if real.match(p) and p!='index.html': os.makedirs(os.path.dirname(f'{O}/{p}'),exist_ok=True); shutil.copy(f'{D}/{p}',f'{O}/{p}'); out.append(p)
json.dump(idx,open(O+'/packs.json','w'))
h=open(D+'/index.html').read()
h=re.sub(r'\s*<link rel="(manifest|canonical|apple-touch-icon)"[^>]*>','',h); h=re.sub(r'\s*<meta (property="og:|name="twitter:)[^>]*>','',h); h=re.sub(r'\s*<script type="application/ld\+json">.*?</script>','',h,flags=re.S)
h=re.sub(r'<title>.*?</title>','<title>Nightfall Drive preview: find the features</title>\n  <meta name="claude:search" content="A private test build of Nightfall Drive, an open-world driving and walking game in the browser. It opens the review branch with the new pause menu: first or third person, a bicycle backflip and a swim, each taught one key at a time.">\n  <meta name="robots" content="noindex">',h,flags=re.S)
shim='''<script>
/* the preview only: a page that blocks storage must still open (finding 1-02) */
for (const k of ['localStorage', 'sessionStorage']) { let ok = false; try { window[k].setItem('_t', '1'); window[k].removeItem('_t'); ok = true; } catch {}
  if (!ok) { const m = new Map(); Object.defineProperty(window, k, { configurable: true, value: { getItem: (x) => m.has(String(x)) ? m.get(String(x)) : null, setItem: (x, v) => { m.set(String(x), String(v)); }, removeItem: (x) => { m.delete(String(x)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } }); } }
/* The preview's own loader: the game asks for its files as it always does, and gets them out of the packs. */
{ const base = new URL('./', document.baseURI).href, index = fetch0('packs.json').then((r) => r.json()), packs = {}, blobs = new Map();
  function fetch0(u, o) { return (window.__fetch0 ??= window.fetch.bind(window))(u, o); }
  const TYPE = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml' };
  const rel = (u) => { const h = new URL(u, document.baseURI).href.split(/[?#]/)[0]; return h.startsWith(base) ? decodeURIComponent(h.slice(base.length)) : h.startsWith(location.origin + '/') ? decodeURIComponent(h.slice(location.origin.length + 1)) : null; };
  const pack = (i) => packs[i] ??= fetch0(base + 'pack' + i + '.bin').then((r) => { if (!r.ok) throw Error('pack ' + i + ' ' + r.status); return r.blob(); });
  const take = async (p) => { const e = (await index)[p]; if (typeof e === 'string') return (await fetch0(base + e)).blob(); return e ? (await pack(e[0])).slice(e[1], e[1] + e[2], TYPE[p.split('.').pop()] || 'application/octet-stream') : null; };
  const make = URL.createObjectURL.bind(URL), drop = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = make(b); if (b instanceof Blob) blobs.set(u, b); return u; }; URL.revokeObjectURL = (u) => { blobs.delete(u); drop(u); };
  window.fetch = async (q, o) => {
    const u = typeof q === 'string' ? q : q?.url ?? String(q), live = blobs.get(u); if (live) return new Response(live, { headers: { 'content-type': live.type } });
    const p = /^(data|blob):/.test(u) ? null : rel(u); if (p && !/^(assets\\/.*\\.(js|css)|pack)/.test(p)) { const b = await take(p); if (b) return new Response(b, { headers: { 'content-type': b.type, 'content-length': String(b.size) } }); if (!(await index)[p]) return new Response('', { status: 404 }); }
    return fetch0(q, o);
  };
  const D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...D, set(v) { const p = /^(data|blob):/.test(v) ? null : rel(v); if (!p) return D.set.call(this, v); take(p).then((b) => D.set.call(this, b ? URL.createObjectURL(b) : v), () => D.set.call(this, v)); } });
}
</script>
'''
h=h.replace('<head>','<head>\n'+shim,1)
h=h.replace('</body>','<div style="position:fixed;right:8px;top:4px;z-index:9;font:11px sans-serif;color:#ffb27a;opacity:.75;pointer-events:none">Preview 864974c, not the live game</div></body>',1)
open(O+'/index.html','w').write(h); out+=['packs.json','index.html']
print(len(out),'files',[f'{len(b)/1048576:.1f}' for b in packs]); json.dump([{'as':p,'path':f'{O}/{p}'} for p in out],open(S+'/preview-list.json','w')); print('\n'.join(out))
