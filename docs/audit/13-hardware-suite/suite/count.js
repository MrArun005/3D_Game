/**
 * The suite's own counts, the same for every version of the game. The game of the audit (a23e3a4) miscounts: three r185
 * leaves out replayed chunks and mipmap passes on WebGPU, books a compressed texture as one byte and a late one as one
 * pixel, and never books the copies with several samples a pixel. Checked against the calls to the graphics interface.
 */
/** WebGPU: from here on a replayed recording and a mipmap pass count like any other draw. True when renderer.info is the whole frame. */
export function wholeFrame(renderer, bundles) {
  const b = renderer.backend, info = renderer.info;
  if (typeof b.beginBundle !== 'function' || b.__replays) return true;       // WebGL draws the chunks one by one; a mended game (review/00-counters) counts for itself
  b.__replays = { bySuite: true };
  const notes = new WeakMap(), update = info.update, finish = b.finishBundle, add = b.addBundle, pictures = b.textureUtils, levels = pictures?._generateMipmaps;
  info.update = function (object, count, instances) {
    const was = this.render.triangles; update.call(this, object, count, instances);
    const now = renderer._currentRenderBundle; if (!now) return;
    let n = notes.get(now); if (!n) notes.set(now, n = { draws: 0, tris: 0, newDraws: 0, newTris: 0, fresh: false });
    n.newDraws++; n.newTris += this.render.triangles - was;
  };
  b.finishBundle = function (context, bundle) { finish.call(this, context, bundle); const n = notes.get(bundle); if (n) { n.draws = n.newDraws; n.tris = n.newTris; n.newDraws = n.newTris = 0; n.fresh = true; } };
  b.addBundle = function (context, bundle) {
    add.call(this, context, bundle); const n = notes.get(bundle); if (!n) return;
    if (n.fresh) n.fresh = false; else { info.render.drawCalls += n.draws; info.render.triangles += n.tris; }
  };
  if (typeof levels === 'function') pictures._generateMipmaps = function (texture, encoder) { levels.call(this, texture, encoder); const n = (texture.mipLevelCount - 1) * texture.depthOrArrayLayers; info.render.drawCalls += n; info.render.triangles += n; };
  for (const g of bundles) g.needsUpdate = true;                             // recorded before we came: record once more, so that there is a note
  return true;
}

const WIDE = { r8unorm: 1, rg8unorm: 2, r16float: 2, depth16unorm: 2, rg32float: 8, rgba16float: 8, rgba32float: 16, 'depth32float-stencil8': 8, 0x8229: 1, 0x822B: 2, 0x822D: 2, 0x81A5: 2, 0x8230: 8, 0x881A: 8, 0x8814: 16, 0x8CAD: 8, 0x8051: 3, 0x8C41: 3 };
const HALF = new Set([0x83F0, 0x83F1, 0x8C4C, 0x8C4D, 0x8DBB, 0x8DBC, 0x9270, 0x9271, 0x9274, 0x9275, 0x9276, 0x9277]);      // WebGL's compressed formats: half a byte a pixel, or one
const FULL = new Set([0x83F2, 0x83F3, 0x8C4E, 0x8C4F, 0x8DBD, 0x8DBE, 0x8E8C, 0x8E8D, 0x8E8E, 0x8E8F, 0x9272, 0x9273, 0x9278, 0x9279, 0x93B0, 0x93D0]);
const width = (f) => WIDE[f] ?? (HALF.has(f) ? 0.5 : FULL.has(f) ? 1 : /^(bc1|bc4|etc2-rgb8|eac-r11)/.test(f) ? 0.5 : /^(bc|etc2|eac|astc-4x4)/.test(f) ? 1 : 4);
const asked = (g) => { let s = 0; for (let l = 0; l < g.mipLevelCount; l++) s += Math.max(1, g.width >> l) * Math.max(1, g.height >> l); return s * g.depthOrArrayLayers * width(g.format); };

/** WebGL tells the levels of a texture but not its size: that is the image's. One that only holds a stand-in, its file not uploaded yet, has no format and costs nothing. */
const known = new WeakMap();
function onWebGL(gl, t, g) {
  if (g.glInternalFormat === undefined || !g.textureGPU) return 0;
  let levels = known.get(g.textureGPU);
  if (levels === undefined) {
    const kind = g.glTextureType, was = gl.getParameter({ [gl.TEXTURE_2D]: gl.TEXTURE_BINDING_2D, [gl.TEXTURE_CUBE_MAP]: gl.TEXTURE_BINDING_CUBE_MAP, [gl.TEXTURE_3D]: gl.TEXTURE_BINDING_3D, [gl.TEXTURE_2D_ARRAY]: gl.TEXTURE_BINDING_2D_ARRAY }[kind]);
    gl.bindTexture(kind, g.textureGPU); levels = gl.getTexParameter(kind, gl.TEXTURE_IMMUTABLE_LEVELS) || 1; gl.bindTexture(kind, was);
    known.set(g.textureGPU, levels);
  }
  const i = t.images?.[0] ?? t.image, image = i?.image ?? i;
  return asked({ width: image?.videoWidth || image?.width || 1, height: image?.videoHeight || image?.height || 1, depthOrArrayLayers: t.isCubeTexture ? 6 : image?.depth || 1, mipLevelCount: levels, format: g.glInternalFormat });
}

/** Bytes asked for: `textures` (one sample a pixel, render targets included) and `picture` (what several samples a pixel cost on top, and WebGL's renderbuffers). */
export function textureBytes(renderer) {
  const b = renderer.backend, info = renderer.info, gl = b.gl, out = { textures: 0, picture: 0 }, targets = new Set();
  for (const t of info.memoryMap.keys()) {
    if (!t.isTexture) continue;
    const g = b.get(t);
    if (!gl) {
      if (!g.texture) continue;
      const one = asked(g.texture); out.textures += one; out.picture += one * ((g.texture.sampleCount ?? 1) - 1) + (g.msaaTexture ? asked(g.msaaTexture) * g.msaaTexture.sampleCount : 0);
      continue;
    }
    if (t.renderTarget) targets.add(t.renderTarget);
    out.textures += onWebGL(gl, t, g);
  }
  for (const target of targets) {
    const g = b.get(target);
    for (const r of [...(g.msaaRenderbuffers ?? []), g.depthRenderbuffer]) {
      if (!r) continue;
      gl.bindRenderbuffer(gl.RENDERBUFFER, r); const ask = (k) => gl.getRenderbufferParameter(gl.RENDERBUFFER, gl[k]);
      out.picture += ask('RENDERBUFFER_WIDTH') * ask('RENDERBUFFER_HEIGHT') * width(ask('RENDERBUFFER_INTERNAL_FORMAT')) * Math.max(1, ask('RENDERBUFFER_SAMPLES'));
    }
  }
  if (gl && targets.size) gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  return out;
}
