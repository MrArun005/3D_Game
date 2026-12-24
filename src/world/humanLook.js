import * as THREE from 'three';
import {
  Fn, If, attribute, texture, textureLoad, ivec2, int, vec2, vec3, vec4, float, floor, fract, sin, cos, abs, max, min, mix, select, step, smoothstep, clamp, dot, cross, normalize, length, exp, sign, atan,
  varying, dFdx, dFdy, cameraViewMatrix, cameraPosition, positionView, positionWorld, mx_noise_float,
} from 'three/tsl';
import { NB } from './humanSkeleton.js';
import { REG, VERT_W, INDEX_W, HAIRLINE, COVER_H, STYLES } from './humanParts.js';

/**
 * How a person looks, close and far: one material whose corners are pulled from
 * the pieces of humanParts.js and whose clothes are drawn by arithmetic.
 *
 * A garment is a few lines of maths in the body's REST position (T-pose, metres:
 * y up, x forward, arms along z): "a zip lies at z = 0", "a cuff is the last 5
 * cm before the wrist". So the same twelve bodies wear jackets, hoodies, shirts
 * and uniforms that fit each of them, there is no texture to load, and the
 * lines stay sharp however close the lens comes. Height goes with colour, so
 * folds, seams, pockets and buttons take the light.
 *
 * Bare arms and legs become sleeves and trousers the same way: pushed out along
 * the normal and coloured as cloth (STYLE.z, STYLE.w).
 */

/* a person's row in the float texture: 36 bones x 3 texels, then these */
export const ROOT = NB * 3, LOOK = ROOT + 1, TINT = ROOT + 2, ANCHORS = ROOT + 8, STYLE = ROOT + 16, SIZES = ROOT + 20, FACE = ROOT + 22, SKIN = ROOT + 24, TEX_W = ROOT + 26;
/** Kinds of top, trousers and shoes the shader can draw. looks.js speaks these names. */
export const TOPS = ['plain', 'stripes', 'check', 'print', 'jacket', 'hoodie', 'suit', 'combat', 'dress', 'shirt', 'raglan', 'cardigan', 'aloha'];
export const BOTTOMS = ['plain', 'camo', 'stripe', 'tailored', 'cargo', 'shorts'];
/** Where shorts end above the knee, and a short sleeve below the shoulder, metres. */
const SHORTS = .055, SLEEVE = .15;
export const SHOES = ['leather', 'trainers', 'boots'];

const bump = (x, c, w) => { const d = x.sub(c).div(w); return exp(d.mul(d).negate()); };
const lum = (c) => dot(c, vec3(.3, .55, .15));

/** How far a point of the skull box is above the hairline: humanParts.js overHairline, the same numbers. */
const hairline = (q) => { const f = max(0, q.x).toVar(), a = min(1, abs(q.z)); return q.y.sub(float(HAIRLINE[0]).add(f.mul(f.sqrt()).mul(HAIRLINE[1])).sub(min(1, max(0, q.x.negate()).mul(1.6)).mul(.62)).add(a.mul(f).mul(HAIRLINE[2]))); };
/** How far hair of style `k` (1.. ; 0 none) lies over a point of the skull box: humanParts.js coverMap. */
const coverAt = (map, q, k) => {
  const lat = atan(q.y, length(q.xz)).div(Math.PI).add(.5).clamp(.5 / COVER_H, 1 - .5 / COVER_H);
  return texture(map, vec2(atan(q.z, q.x).div(2 * Math.PI).add(.5), k.sub(1).max(0).add(lat).div(STYLES.length))).level(0).x.mul(step(.5, k));
};
/** Four-colour camouflage at a point of the body, on ground colour T. */
const camo = (p, T, S, seed, px) => {
  const c1 = mx_noise_float(p.mul(vec3(15, 21, 13)).add(seed.mul(9))).toVar(), c2 = mx_noise_float(p.mul(vec3(26, 34, 24)).add(31)).toVar(), e = px.mul(4);
  return mix(mix(mix(T.mul(.5), T.mul(.27), smoothstep(.02, e.add(.04), c1)), S.mul(.75), smoothstep(.12, e.add(.14), c2)), T.mul(.1), smoothstep(.27, .29, c1.sub(c2.mul(.4))));
};

/**
 * @param people the pose texture   @param maps { color, data }
 * @param geo { verts, index } textures of this level's pieces
 * @param opts { bones, detail 2 near | 1 mid | 0 far, shadow }
 */
export function humanMaterial(people, maps, geo, { bones, detail, shadow = false }) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });   // hair cards show both faces
  m.name = shadow ? 'humans-shadow' : 'humans';
  const vUv = varying(vec2(), 'vHumanUv'), vP = varying(vec3(), 'vHumanP'), vN = varying(vec3(), 'vHumanN'), vMat = varying(vec4(), 'vHumanMat'), vTint = varying(vec4(), 'vHumanTint');

  m.positionNode = Fn(() => {
    const row = int(attribute('aRow', 'float').add(.5)).toVar(), cell = (x) => textureLoad(people, ivec2(x, row));
    // which corner of which piece: body, hair, headwear, gear in a row; past the last one every corner is the same point
    const c = attribute('position', 'vec3').x.toVar(), B = attribute('aBase', 'vec4').toVar(), E = attribute('aEnd', 'vec4').toVar();
    const first = select(c.lessThan(E.x), B.x, select(c.lessThan(E.y), B.y, select(c.lessThan(E.z), B.z, B.w))).toVar();
    const at = int(select(c.lessThan(E.w), first.add(c), B.x).add(.5)).toVar();
    const v = int(textureLoad(geo.index, ivec2(at.mod(INDEX_W), at.div(INDEX_W))).x.add(.5)).mul(4).toVar();
    const f = (k) => { const i = v.add(k); return textureLoad(geo.verts, ivec2(i.mod(VERT_W), i.div(VERT_W))).toVar(); };
    const t0 = f(0), t1 = f(1), t2 = f(2), t3 = f(3), reg = floor(t0.w.add(.5)).toVar(), n0 = t1.xyz;
    const anchor = int(t3.w.add(.5)).mul(2).add(ANCHORS).toVar(), Ac = cell(anchor).toVar(), Ah = cell(anchor.add(1)).toVar();
    const rest = t0.xyz.mul(Ah.xyz).add(Ac.xyz).toVar();
    vP.assign(rest);
    const p = rest.toVar(), look = cell(int(LOOK)).toVar();
    if (!shadow || detail) {
      const S0 = cell(int(STYLE)).toVar(), S1 = cell(int(STYLE + 1)).toVar(), S3 = cell(int(STYLE + 3)).toVar(), Z0 = cell(int(SIZES)).toVar(), Z1 = cell(int(SIZES + 1)).toVar();
      const az = abs(rest.z).toVar(), body = step(t3.w, .5).toVar(), y = rest.y;
      // stouter or slimmer: the trunk most, the belly in front, limbs a little
      const trunk = smoothstep(Z0.w.sub(.16), Z0.w.add(.05), y).mul(smoothstep(Z1.z, Z1.z.sub(.1), y)).mul(smoothstep(Z0.z.add(.1), Z0.z.sub(.04), az));
      const belly = bump(y, Z0.w.add(.13), .11).mul(smoothstep(.0, .1, rest.x)).mul(max(S1.x, 0));
      const limb = step(Z0.y.add(.03), y).mul(step(az, Z0.x.sub(.03))).mul(step(y, Z1.z.sub(.02)));
      const push = S1.x.mul(trunk.mul(.017).add(limb.mul(.004))).add(belly.mul(.03)).toVar();
      // cloth where there was skin, and room in a jacket
      const skin = select(reg.equal(REG.skin), 1, 0).toVar(), roomy = step(3.5, S0.x).mul(step(S0.x, 8.5));
      push.addAssign(skin.mul(S0.z.max(0)).mul(step(y, Z1.z.sub(.03))).mul(step(Z0.w, y)).mul(smoothstep(Z0.x.sub(.004), Z0.x.sub(.022), az)).mul(smoothstep(Z1.y.sub(.004), Z1.y.add(.018), az).mul(bump(az, Z1.y, .11)).mul(step(Z1.y.add(.06), Z0.x)).mul(.007).add(.011)).mul(max(smoothstep(Z1.y.sub(.016), Z1.y.add(.004), az), step(az, Z0.z.sub(.02)).mul(max(smoothstep(-.02, -.045, rest.x), smoothstep(Z1.z.sub(.23), Z1.z.sub(.255), y))))));
      push.subAssign(select(reg.equal(REG.top), 1, 0).mul(S0.z.max(0)).mul(step(Z1.y.add(.06), Z0.x)).mul(smoothstep(Z1.y.sub(.06), Z1.y, az)).mul(.003));       // a short sleeve drawn long: no step where it ended
      push.addAssign(skin.mul(S0.w).mul(step(y, Z0.w.add(.05))).mul(smoothstep(Z0.y.sub(.012), Z0.y.add(.02), y)).mul(.012));
      push.addAssign(select(reg.equal(REG.top), 1, 0).mul(roomy).mul(smoothstep(Z1.z, Z1.z.sub(.07), y)).mul(.005));
      push.addAssign(select(reg.equal(REG.bottom), 1, 0).mul(step(.1, S3.z)).mul(smoothstep(S3.z.sub(.012), S3.z, y)).mul(.013));
      const loose = select(S0.y.greaterThan(3.5).or(S0.y.sub(1).abs().lessThan(.5)), 1, 0);
      push.addAssign(max(select(reg.equal(REG.bottom), 1, 0), skin.mul(S0.w)).mul(loose).mul(smoothstep(Z0.y.add(.02), Z0.y.add(.1), y)).mul(smoothstep(Z0.w.sub(.02), Z0.w.sub(.14), y)).mul(.014));
      push.addAssign(select(S0.x.sub(7).abs().lessThan(.5), .006, 0).mul(max(select(reg.equal(REG.top), 1, 0), skin.mul(S0.z.max(0)).mul(step(Z0.w, y)).mul(step(.1, az)))).mul(smoothstep(Z1.z, Z1.z.sub(.07), y)));
      push.subAssign(select(reg.equal(REG.accent), 1, 0).mul(smoothstep(.06, .08, az)).mul(.012));
      // shorts and short sleeves on a body in long ones: below the cut the cloth draws in to where the skin is
      const kneeY = Z0.y.add(Z0.w).mul(.5).add(SHORTS), cutY = select(S0.y.greaterThan(4.5), 1, 0).mul(select(reg.equal(REG.bottom), 1, 0)).toVar(), cutZ = select(S0.z.lessThan(-.5), 1, 0).mul(select(reg.equal(REG.top), 1, 0)).mul(step(Z1.z.sub(.35), y)).toVar();
      push.assign(mix(push, float(-.011).sub(smoothstep(Z0.y.add(.22), Z0.y.add(.04), y).mul(.012)), cutY.mul(step(y, kneeY)))); push.addAssign(cutY.mul(smoothstep(kneeY.sub(.004), kneeY, y)).mul(smoothstep(kneeY.add(.16), kneeY, y)).mul(.012));
      push.assign(mix(push, float(-.007).sub(smoothstep(Z0.x.sub(.12), Z0.x.sub(.01), az).mul(.004)), cutZ.mul(step(Z0.z.add(SLEEVE), az)))); push.addAssign(cutZ.mul(smoothstep(Z0.z.add(SLEEVE), Z0.z.add(SLEEVE - .004), az)).mul(smoothstep(Z0.z.add(.02), Z0.z.add(SLEEVE), az)).mul(.009));       // a shirt stays under its jacket
      p.addAssign(n0.mul(push.mul(body)));
      if (detail) {
        // no two faces alike: jaw, nose, chin, cheeks; and the lids come down to blink
        const F = cell(int(FACE)).toVar(), M = cell(int(FACE + 1)).toVar(), Sc = cell(int(ANCHORS + 2)), Sh = cell(int(ANCHORS + 3));
        const q = rest.sub(Sc.xyz).div(Sh.xyz).toVar(), head = body.mul(step(-1.7, q.y)).mul(step(az, .13)).mul(max(skin, select(reg.equal(REG.eye), 1, 0))).toVar();
        // a skull rounder than the one the hair was cut for comes through it: tuck it in where hair lies over it
        const tuck = max(coverAt(maps.cover, q, S3.w), step(.5, S3.w).mul(smoothstep(.1, .3, hairline(q)))).mul(smoothstep(-.12, .22, hairline(q))).mul(step(Sh.w, abs(q.z)).mul(step(q.y, .19)).oneMinus()).mul(skin).mul(head).toVar();
        p.subAssign(normalize(q.add(vec3(0, .15, 0))).mul(tuck).mul(.011));
        const jaw = smoothstep(-.1, -.8, q.y).mul(smoothstep(-1.65, -1.0, q.y)), front = smoothstep(.55, .95, q.x), dy = y.sub(F.y).toVar();
        const nose = bump(rest.z, 0, .013).mul(smoothstep(-.058, -.036, dy)).mul(smoothstep(.012, -.02, dy)).mul(front);
        const cheek = bump(dy, -.036, .017).mul(smoothstep(.2, .8, q.x)), chin = bump(dy, -.104, .02).mul(front);
        p.z.mulAssign(float(1).add(head.mul(M.x.mul(jaw).mul(.09).add(M.w.mul(cheek).mul(.05)).add(M.y.mul(nose).mul(.12)))));
        p.x.addAssign(head.mul(M.y.mul(nose).mul(.0045).add(M.z.mul(chin).mul(.004))));
        p.y.subAssign(head.mul(M.z.mul(chin).mul(.005)));
        const lid = skin.mul(head).mul(smoothstep(.02, .013, abs(az.sub(F.z)))).mul(smoothstep(.0, .003, dy)).mul(smoothstep(.0155, .009, dy)).mul(front).mul(look.w);
        p.y.subAssign(lid.mul(dy.add(.005))); p.x.addAssign(lid.mul(.0016));
        if (detail > 1) {
          // talking: humanMouth.js says how much each point goes with the jaw and with the lips, humans.js setMouth how far (look.z: open in the fraction, round in fifteenths)
          const code = t3.w.negate().max(0).mul(64).mul(body), jawK = floor(code).div(63).toVar(), lipK = fract(code).toVar(), open = fract(look.z).toVar(), round = floor(look.z).div(15).sub(1).toVar();
          p.y.subAssign(jawK.mul(open).mul(.0125)); p.x.subAssign(jawK.mul(open).mul(.0055));
          p.z.mulAssign(float(1).sub(lipK.mul(round).mul(select(round.greaterThan(0), .24, .1)))); p.x.addAssign(lipK.mul(round.max(0)).mul(.0045));
        }
      }
    }
    const P = vec3(0).toVar(), N = vec3(0).toVar(), h = vec4(p, 1).toVar(), n = vec4(n0, 0).toVar();
    const j1 = floor(t2.x.div(64)).toVar(), j3 = floor(t2.y.div(64)).toVar(), sum = bones === 4 ? float(1) : bones === 3 ? t2.z.add(t2.w).add(t3.x) : t2.z.add(t2.w);
    const J = [t2.x.sub(j1.mul(64)), j1, t2.y.sub(j3.mul(64)), j3], W = [t2.z, t2.w, t3.x, float(1).sub(t2.z).sub(t2.w).sub(t3.x)];
    for (let k = 0; k < bones; k++) {
      const b = int(J[k].add(.5)).mul(3).toVar(), w = W[k].div(sum);
      const r0 = cell(b).toVar(), r1 = cell(b.add(1)).toVar(), r2 = cell(b.add(2)).toVar();
      P.addAssign(vec3(dot(r0, h), dot(r1, h), dot(r2, h)).mul(w));
      N.addAssign(vec3(dot(r0, n), dot(r1, n), dot(r2, n)).mul(w));
    }
    const root = cell(int(ROOT)).toVar(), co = cos(root.w).toVar(), s = sin(root.w).toVar();
    const turn = (a) => vec3(a.x.mul(co).add(a.z.mul(s)), a.y, a.z.mul(co).sub(a.x.mul(s)));
    vN.assign(turn(N));
    /* a kit piece brings its colour in uv.x (24 bits) or names a tint slot (-1..-6); uv.y is its roughness, over 1 a metal */
    const kit = select(reg.equal(REG.kit), 1, 0).toVar(), u = t3.y, r = u.mod(256), g = floor(u.div(256)).mod(256), bl = floor(u.div(65536)), slot = u.negate().sub(1);
    const own = vec3(r, g, bl).div(255), tinted = cell(int(select(slot.lessThan(4.5), slot, 0).add(.5).max(0)).add(TINT)).xyz.mul(.5), trim = cell(int(STYLE + 2)).xyz;
    vTint.assign(vec4(mix(own, select(slot.greaterThan(4.5), trim, tinted), step(u, -.5)), t3.z));
    vUv.assign(mix(vec2(t3.y, t3.z), vec2(0, 0), kit));
    // the occlusion was baked under the hair they came with: under any other it is a dark patch on the forehead
    const other = (!shadow || detail) ? cell(int(FACE)).w.min(1).mul(select(reg.equal(REG.skin), 1, 0)).mul(step(abs(rest.z), .13)).mul(smoothstep(-.17, -.1, rest.y.sub(cell(int(FACE)).y))).toVar() : float(0);
    if (!shadow || detail) vTint.w.assign(mix(vTint.w, other, kit.oneMinus()));
    vMat.assign(vec4(reg, mix(t1.w, max(t1.w, .88), other), float(row), select(reg.equal(REG.hair).and(u.lessThan(-.5)), 1, 0)));
    return turn(P).mul(look.y).add(root.xyz);
  })();

  const reg = floor(vMat.x.add(.5)), is = (r) => reg.equal(r), flag = (r) => select(is(r), 1, 0);
  const uv = clamp(vUv, 0, 1), data = texture(maps.data, uv).toVar();
  /* `mix`, never `select`, over anything that reads `data`: select compiles to an
     if/else, the texture read lands inside whichever branch was built first and
     the other branch sees zero (the first build drew twelve bald people). */
  const hair = flag(REG.hair).toVar(), made = step(.5, vMat.w).toVar();
  const frow = int(floor(vMat.z.add(.5))), cellF = (x) => textureLoad(people, ivec2(int(x), frow));
  const card = clamp(data.z.sub(.38).mul(4).add(.5), 0, 1);
  const thin = Fn(() => {                           // hair that is going: fewer strands, first at the temples and the crown
    if (detail === 0) return float(1);
    const S1 = cellF(STYLE + 1), q = vP.sub(cellF(ANCHORS + 2).xyz).div(cellF(ANCHORS + 3).xyz).toVar();
    const top = smoothstep(.35, 1.0, q.y).toVar(), n = mx_noise_float(vec3(q.z.mul(16), q.x.mul(2.2), q.y.mul(2))).mul(.5).add(.5);
    return step(S1.y.mul(top).mul(.78), n);
  })();
  // a shell's edge is not a line: strands of different length
  const edge = Fn(() => { if (shadow || !detail) return float(1); const q = vP.sub(cellF(ANCHORS + 2).xyz).div(cellF(ANCHORS + 3).xyz).toVar(); return step(mx_noise_float(vec3(q.z.mul(34), q.y.mul(5), q.x.mul(24))).mul(.07).add(.015), max(hairline(q), step(q.x, -1.12))); })();
  m.opacityNode = mix(float(1), mix(card, edge, made).mul(shadow ? 1 : thin), hair);
  m.alphaTest = .5;
  if (shadow) { m.colorNode = vec4(1); return m; }

  const texel = texture(maps.color, uv).xyz.toVar();
  const dPx = dFdx(vP).toVar(), dPy = dFdy(vP).toVar(), pxOut = max(length(dPx), length(dPy)).toVar();       // metres of cloth in a pixel
  /* xyz the colour, + 4 in red for metal, + 4 in green for cloth where the mesh says skin; w the height in metres */
  const surf = Fn(() => {
    /* everything two branches share is a variable made BEFORE the branches: a
       plain node is emitted where it is first used, and the other arms read zero */
    const tex = texel.toVar(), px = pxOut.toVar(), p = vP.toVar(), y = p.y.toVar(), az = abs(p.z).toVar(), col = vec3(0).toVar(), h = float(0).toVar(), metal = float(0).toVar();
    const S0 = cellF(STYLE).toVar(), S1 = cellF(STYLE + 1).toVar(), S2 = cellF(STYLE + 2).toVar(), S3 = cellF(STYLE + 3).toVar(), Z0 = cellF(SIZES).toVar(), Z1 = cellF(SIZES + 1).toVar();
    const wrist = Z0.x, ankle = Z0.y, shoulder = Z0.z, hip = Z0.w, hem = Z1.x, collar = Z1.z, seed = S3.y;
    const tint = (k) => cellF(TINT + k).xyz, trim = S2.xyz.toVar();
    const ln = (d, w) => smoothstep(float(w), px.add(w), abs(d)).oneMinus();                                  // a line w either side of d = 0, soft by a pixel
    const inside = (d) => smoothstep(px.negate(), px, d);                                                  // 1 where d > 0
    // what this really is: skin under a sleeve is cloth, trousers under a jacket are jacket
    const skin = flag(REG.skin).toVar(), torso = step(y, collar.sub(.03)).mul(step(hip.sub(.02), y));
    const sleeved = skin.mul(step(.5, S0.z)).mul(torso).mul(max(max(step(shoulder.sub(.02), az), step(p.x, -.02)), step(y, collar.sub(.23)))).mul(step(az, wrist.sub(.012))).toVar();
    const legged = skin.mul(step(.5, S0.w)).mul(step(y, hip.add(.05))).mul(step(ankle, y)).mul(step(az, .4)).mul(sleeved.oneMinus()).toVar();
    const over = flag(REG.bottom).mul(step(.1, S3.z)).mul(step(S3.z, y)).toVar();
    const top = max(max(flag(REG.top), sleeved), over).toVar(), bottom = max(flag(REG.bottom).mul(over.oneMinus()), legged).toVar(), bare = skin.mul(sleeved.oneMinus()).mul(legged.oneMinus()).toVar();
    const drawn = step(.5, S0.x), was = mix(tex, vec3(.5), max(max(sleeved, legged), max(over, top.mul(max(drawn.mul(.45), step(.5, S0.z)))))).toVar();     // a drawn garment keeps only half of the old one's shading
    const end = mix(hem, min(hem, S3.z), step(.1, S3.z)).toVar(), cuff = mix(Z1.y, wrist.sub(.012), step(.5, S0.z)).toVar();
    const arm = step(shoulder.sub(.012), az).mul(step(collar.sub(.35), y)).toVar(), front = smoothstep(.0, .03, p.x).toVar(), side = sign(p.z).toVar();
    const d = collar.sub(y).toVar(), up = y.sub(end).toVar(), out = cuff.sub(az).toVar();

    If(top.greaterThan(.5), () => {
      const T = tint(0).toVar(), A = tint(3).mul(.5).toVar(); col.assign(was.mul(T));
      const flat = T.mul(.5).toVar(), S = trim, kind = S0.x;
      const seam = float(0).toVar(), ribs = float(0).toVar();
      If(kind.lessThan(.5), () => { }).ElseIf(kind.lessThan(3.5), () => {
        const run = mix(y, az, arm).toVar(), across = mix(p.z, p.x.mul(1.3), arm);
        If(kind.lessThan(1.5), () => { const t = fract(run.div(.045)); col.assign(mix(col, S.mul(lum(was).mul(2)), smoothstep(.0, px.mul(30), t).mul(smoothstep(.36, float(.36).sub(px.mul(30)), t)))); })
          .ElseIf(kind.lessThan(2.5), () => {
            const b = (v, w) => { const t = abs(fract(v.div(.062)).sub(.5)); return smoothstep(float(w).add(px.mul(18)), float(w), t); };
            const e = b(run, .16), g = b(across, .16);
            col.assign(mix(col, S.mul(lum(was).mul(2)), e.add(g).mul(.42))); col.mulAssign(float(1).sub(b(run.add(.031), .03).add(b(across.add(.031), .03)).mul(.3)));
          }).Else(() => {
            // something printed on the chest: a disc, bars, or a mountain
            const a = vec2(p.z, d.sub(.19)).toVar(), w = fract(seed.mul(7.31)).toVar(), k = float(0).toVar();
            If(w.lessThan(.34), () => { k.assign(inside(float(.062).sub(length(a))).mul(float(1).sub(ln(a.y.add(a.x.mul(.4)), .007)))); })
              .ElseIf(w.lessThan(.67), () => { k.assign(inside(float(.085).sub(abs(a.x))).mul(inside(float(.045).sub(abs(a.y)))).mul(step(.38, fract(a.y.div(.026))))); })
              .Else(() => { const r = abs(a.x).mul(1.1).sub(a.y.add(.05).negate()); k.assign(inside(float(.035).sub(r)).mul(inside(a.y.add(.075)).mul(inside(float(.06).sub(a.y)))).mul(float(1).sub(ln(r.sub(.012), .004)))); });
            col.assign(mix(col, S, k.mul(front).mul(arm.oneMinus())));
          });
      }).ElseIf(kind.lessThan(5.5), () => {
        /* a zipped jacket or a hoodie: knitted neck, cuffs and hem */
        const J = step(kind, 4.5).toVar(), knit = mix(flat.mul(.82), S, J);
        ribs.assign(max(max(inside(float(.052).sub(up)), inside(float(.048).sub(out)).mul(arm)), inside(float(.026).sub(d)).mul(arm.oneMinus())));
        col.assign(mix(col, knit, ribs));
        const neck = inside(mix(float(.02), float(.05), J).sub(d.mul(mix(.6, .36, J))).sub(az)).mul(front).mul(arm.oneMinus()).toVar();     // the tee at the throat
        col.assign(mix(col, A, neck)); h.subAssign(neck.mul(.002)); ribs.mulAssign(neck.oneMinus());
        const zip = ln(p.z, .0032).mul(J).mul(front).mul(neck.oneMinus());
        col.assign(mix(col, vec3(.42, .42, .4).mul(float(.65).add(sin(y.mul(1500)).mul(.35))), zip)); metal.assign(zip); h.addAssign(ln(p.z, .011).mul(J).mul(front).mul(neck.oneMinus()).mul(.0016));
        const slant = az.sub(.105).sub(up.sub(.16).mul(.3)); seam.assign(max(seam, ln(slant, .0045).mul(J).mul(inside(float(.065).sub(abs(up.sub(.15))))).mul(front)));                                 // slit pockets
        const zipArm = ln(p.x.sub(.01), .003).mul(J).mul(arm).mul(step(p.z, 0)).mul(inside(float(.05).sub(abs(az.sub(shoulder.add(.11)))))).mul(step(Z1.w, 1)); col.assign(mix(col, S.mul(.7), zipArm));
        // the hoodie's pouch and strings
        const pw = float(.125).sub(max(0, up.sub(.13)).mul(.75)), pouch = inside(pw.sub(az)).mul(inside(float(.075).sub(abs(up.sub(.135))))).mul(front).mul(J.oneMinus()).mul(arm.oneMinus());
        h.addAssign(pouch.mul(.0028)); seam.assign(max(seam, ln(pw.sub(az).sub(.004), .0018).mul(pouch)));
        const cord = ln(az.sub(.032).add(d.mul(.03)), .0026).mul(inside(d.sub(.03))).mul(inside(float(.2).sub(d).sub(side.mul(.012)))).mul(front).mul(J.oneMinus());
        col.assign(mix(col, A.mul(.9), cord)); h.addAssign(cord.mul(.003));
        h.addAssign(sin(up.sub(.052).mul(60).clamp(0, 3.14)).mul(.0024).add(sin(out.sub(.048).mul(70).clamp(0, 3.14)).mul(arm).mul(.002)));       // blousing over the knit
      }).ElseIf(kind.lessThan(6.5).or(kind.sub(8).abs().lessThan(.5)), () => {
        /* a suit, or a uniform tunic cut like one */
        const U = step(7.5, kind).toVar(), deep = mix(float(.3), float(.15), U).toVar(), w = max(0, float(1).sub(d.div(deep))).mul(mix(.078, .058, U)).toVar();
        col.assign(mix(col, flat.mul(lum(was).add(.5)), .75));
        const vee = inside(w.sub(az)).mul(front).mul(inside(deep.sub(d))).mul(arm.oneMinus()).toVar(), tie = inside(float(.013).add(d.mul(.045)).sub(az)).mul(vee);
        const shirt = A.mul(float(1).sub(ln(d.sub(.028).add(az.mul(.5)), .002).mul(.35)));                                                                      // its collar's edge
        const knotD = d.sub(.03), silk = mix(S, vec3(.02), U).mul(float(.75).add(step(.5, fract(y.add(p.z).mul(48))).mul(.45))).mul(mix(1, .6, ln(knotD.sub(.024), .002)));
        const lapelW = float(.052).mul(smoothstep(deep, deep.sub(.12), d)).mul(smoothstep(-.02, .06, d)), lapel = inside(w.add(lapelW).sub(az)).mul(vee.oneMinus()).mul(inside(deep.sub(d))).mul(front).mul(arm.oneMinus());
        h.addAssign(lapel.mul(.0024)); col.assign(mix(col, col.mul(.9), lapel)); seam.assign(max(seam, ln(w.add(lapelW).sub(az), .0016).mul(inside(deep.sub(d))).mul(step(.03, d)).mul(front).mul(arm.oneMinus()))); seam.assign(max(seam, ln(d.sub(.085).sub(az.sub(w).mul(.4)), .0016).mul(lapel).mul(step(w.add(.02), az))));          // the notch
        col.assign(mix(col, mix(shirt, silk, tie), vee)); h.addAssign(tie.mul(.003)); h.subAssign(vee.mul(.002));
        seam.assign(max(seam, ln(p.z.sub(.008), .0016).mul(front).mul(inside(d.sub(deep))).mul(arm.oneMinus())));                                                      // where it closes
        const row = d.sub(deep).sub(.012).div(mix(.1, .068, U)), nb = floor(row.add(.5)), on = step(-.2, nb).mul(step(nb, mix(1.2, 3.2, U))), bt = length(vec2(p.z.add(.012), row.sub(nb).mul(mix(.1, .068, U))));
        const button = inside(float(.0078).sub(bt)).mul(on).mul(front).mul(arm.oneMinus()); col.assign(mix(col, mix(vec3(.02), vec3(.62, .4, .13), U), button)); metal.assign(max(metal, button.mul(U))); h.addAssign(button.mul(.003));
        const flap = inside(float(.056).sub(abs(az.sub(.11)))).mul(inside(float(.022).sub(abs(up.sub(.145))))).mul(front).mul(arm.oneMinus()), chest = inside(float(.044).sub(abs(az.sub(.092)))).mul(inside(float(.05).sub(abs(d.sub(.235))))).mul(front).mul(U).mul(arm.oneMinus());
        h.addAssign(max(flap, chest).mul(.0024)); seam.assign(max(seam, ln(up.sub(.123), .0016).mul(inside(float(.056).sub(abs(az.sub(.11))))).mul(front).mul(arm.oneMinus())));
        const cloth = inside(float(.04).sub(abs(p.z.add(.098)))).mul(inside(float(.008).sub(abs(d.sub(.2))))).mul(front).mul(U.oneMinus()).mul(arm.oneMinus()); col.assign(mix(col, A, cloth));                                                   // a handkerchief
        // ribbons over medals on the left breast, bars on the shoulders, rings at the cuff
        const mz = p.z.add(.094), my = d.sub(.155), bar = inside(float(.045).sub(abs(mz))).mul(inside(float(.018).sub(abs(my)))).mul(front).mul(U).mul(arm.oneMinus());
        const cx = floor(mz.add(.045).div(.0225)), cy = floor(my.add(.018).div(.012)), hue = fract(sin(cx.mul(12.9).add(cy.mul(47.3))).mul(437.5)), strip = step(.33, fract(mz.div(.0075)));
        const rib = mix(mix(vec3(.55, .03, .03), vec3(.03, .07, .35), step(.35, hue)), vec3(.75, .5, .06), step(.7, hue)); col.assign(mix(col, mix(rib, vec3(.8), strip.mul(.45)), bar)); h.addAssign(bar.mul(.002));
        const c5 = floor(mz.add(.045).div(.0225)).add(.5).mul(.0225).sub(.045), disc = inside(float(.0088).sub(length(vec2(mz.sub(c5), my.sub(.053))))).mul(inside(float(.044).sub(abs(mz)))).mul(front).mul(U).mul(arm.oneMinus());
        const hang = inside(float(.007).sub(abs(mz.sub(c5)))).mul(inside(float(.0135).sub(abs(my.sub(.032))))).mul(inside(float(.044).sub(abs(mz)))).mul(front).mul(U).mul(arm.oneMinus());
        col.assign(mix(col, rib, hang)); col.assign(mix(col, vec3(.7, .46, .14), disc)); metal.assign(max(metal, disc)); h.addAssign(disc.mul(.003));
        const board = inside(float(.024).sub(abs(p.x.add(.005)))).mul(inside(float(.05).sub(abs(az.sub(shoulder.sub(.055)))))).mul(step(shoulder.sub(.13), az)).mul(step(d, .13)).mul(U); col.assign(mix(col, mix(vec3(.55, .36, .1), flat.mul(.6), inside(float(.019).sub(abs(p.x.add(.005))))), board)); h.addAssign(board.mul(.003));
        const ring = max(ln(out.sub(.06), .005), ln(out.sub(.08), .0035)).mul(arm).mul(U); col.assign(mix(col, vec3(.6, .4, .12), ring)); h.addAssign(ring.mul(.0015));
      }).ElseIf(kind.lessThan(7.5), () => {
        /* a soldier's shirt: camouflage, slanted pockets, name tapes, a patch on the arm */
        col.assign(camo(p, T, S, seed, px).mul(lum(was).add(.5)));
        const ch = d.sub(.2).add(az.mul(.18)), pk = inside(float(.056).sub(abs(az.sub(.088)))).mul(front).mul(arm.oneMinus()).toVar(), flap = pk.mul(inside(float(.018).sub(abs(ch)))), bag = pk.mul(inside(float(.055).sub(abs(ch.sub(.04)))));
        h.addAssign(max(flap.mul(.004), bag.mul(.002))); seam.assign(max(seam, max(ln(ch.sub(.018), .0014), ln(ch.sub(.095), .0014)).mul(pk)));
        const tape = pk.mul(inside(float(.0105).sub(abs(d.sub(.158).add(az.mul(.1)))))); col.assign(mix(col, T.mul(.42), tape)); col.assign(mix(col, vec3(.015), tape.mul(step(.42, fract(az.div(.0105)))).mul(inside(float(.0055).sub(abs(d.sub(.158).add(az.mul(.1)))))).mul(inside(float(.036).sub(abs(az.sub(.088)))))));
        const rank = inside(float(.017).sub(max(abs(p.z), abs(d.sub(.15)).mul(.7)))).mul(front).mul(arm.oneMinus()); col.assign(mix(col, T.mul(.4), rank)); col.assign(mix(col, vec3(.02), rank.mul(step(.5, fract(d.add(az.mul(.8)).div(.0125))))));
        const patch = inside(float(.024).sub(length(vec2(p.x.sub(.008), az.sub(shoulder.add(.085)))))).mul(arm); col.assign(mix(col, mix(S.mul(.5), vec3(.5, .34, .1), step(.4, fract(length(vec2(p.x.sub(.008), az.sub(shoulder.add(.085)))).div(.017)))), patch));
        const placket = ln(p.z.sub(.016), .0014).mul(front).mul(arm.oneMinus()); seam.assign(max(seam, placket)); h.addAssign(inside(float(.017).sub(az)).mul(front).mul(arm.oneMinus()).mul(.0018));
        seam.assign(max(seam, max(ln(out.sub(.045), .0014).mul(arm), ln(d.sub(.03), .0016).mul(arm.oneMinus()))));
      }).ElseIf(kind.lessThan(9.5), () => {
        /* a buttoned shirt: collar, placket, a pocket */
        const plk = inside(float(.0145).sub(az)).mul(front).mul(arm.oneMinus()); h.addAssign(plk.mul(.0014)); seam.assign(ln(az.sub(.0145), .001).mul(front).mul(arm.oneMinus()));
        const t = fract(d.sub(.05).div(.088)).sub(.5).mul(.088), b = inside(float(.0056).sub(length(vec2(p.z, t)))).mul(front).mul(arm.oneMinus()); col.assign(mix(col, S, b)); h.addAssign(b.mul(.0022));
        const w = float(.062).sub(d.mul(.55)), leaf = inside(float(.052).sub(d)).mul(inside(az.sub(float(.022).sub(d.mul(.1))))).mul(arm.oneMinus()).mul(inside(float(.075).sub(az))); h.addAssign(leaf.mul(.0035)); col.assign(mix(col, col.mul(1.12), leaf)); seam.assign(max(seam, ln(float(.052).sub(d), .0014).mul(inside(float(.075).sub(az))).mul(front))); void w;
        const pk = inside(float(.047).sub(abs(p.z.add(.088)))).mul(inside(float(.05).sub(abs(d.sub(.21))))).mul(front).mul(arm.oneMinus()); h.addAssign(pk.mul(.0015)); seam.assign(max(seam, ln(d.sub(.176), .0012).mul(pk)));
        seam.assign(max(seam, max(ln(out.sub(.055), .0014).mul(arm), ln(d.sub(.11), .0014).mul(front.oneMinus()).mul(arm.oneMinus()))));
      }).ElseIf(kind.lessThan(10.5), () => { col.assign(mix(col, S.mul(lum(was).mul(2)), max(inside(az.sub(shoulder.sub(.06)).add(d.sub(.1).mul(-.55))), inside(float(.02).sub(d)))));
      }).ElseIf(kind.lessThan(11.5), () => {
        const gap = float(.034).add(smoothstep(.3, .02, d).mul(.018)).toVar(), open = inside(gap.sub(az)).mul(front).mul(arm.oneMinus());
        const e = inside(gap.add(.02).sub(az)).mul(open.oneMinus()).mul(front).mul(arm.oneMinus()); ribs.assign(max(e.mul(.0), max(inside(float(.045).sub(up)).mul(open.oneMinus()), inside(float(.045).sub(out)).mul(arm))));
        col.assign(mix(col, A.mul(lum(was).mul(2)), open)); h.addAssign(e.mul(.0022)); h.subAssign(open.mul(.0025)); seam.assign(ln(az.sub(gap), .0018).mul(front).mul(arm.oneMinus()));
        const t = fract(d.div(.085)).sub(.5).mul(.085), b = inside(float(.006).sub(length(vec2(p.z.sub(gap).sub(.01), t)))).mul(front).mul(arm.oneMinus()).mul(step(.12, d)); col.assign(mix(col, S, b)); h.addAssign(b.mul(.002));
      }).Else(() => {
        /* a holiday shirt: big flowers and leaves over the ground, an open collar, a line of buttons */
        const u = vec2(mix(p.z.add(p.x.mul(front.mul(2).sub(1)).mul(.7)), p.x.mul(1.4), arm), mix(y, az, arm)).div(.105).add(seed.mul(13)).toVar(), row = floor(u.y), q = vec2(u.x.add(row.mul(.5)), u.y), c = floor(q), f = fract(q).sub(.5).toVar();
        const r1 = fract(sin(c.x.mul(127.1).add(c.y.mul(311.7))).mul(4375.5)), a = atan(f.y, f.x).add(r1.mul(6.28)), R = length(f), petal = cos(a.mul(5)).mul(.085).add(.27).toVar(), aa = px.mul(11);
        const flower = smoothstep(aa.negate(), aa, petal.sub(R)), core = smoothstep(aa.negate(), aa, float(.075).sub(R)), b = a.mul(1.5), leaf = smoothstep(aa.negate(), aa, abs(sin(b)).mul(.52).sub(R).sub(.03)).mul(step(.18, R)).mul(flower.oneMinus());
        col.assign(mix(col, mix(S.mul(.45), vec3(.03, .2, .09), .55), leaf.mul(.9))); col.assign(mix(col, S.mul(float(1.05).sub(petal.sub(R).mul(1.3))), flower)); col.assign(mix(col, vec3(.8, .48, .06), core)); h.addAssign(flower.mul(.0002));
        const w = float(.03).add(smoothstep(.13, .0, d).mul(.035)), vee = inside(float(1).sub(d.div(.125)).mul(.05).sub(az)).mul(inside(float(.125).sub(d))).mul(front).mul(arm.oneMinus());
        col.assign(mix(col, cellF(SKIN).xyz.mul(tint(5)).mul(.92), vee)); h.subAssign(vee.mul(.002)); const lap = inside(w.mul(1.35).sub(az)).mul(vee.oneMinus()).mul(inside(float(.135).sub(d))).mul(front).mul(arm.oneMinus()); h.addAssign(lap.mul(.0026)); seam.assign(max(seam, ln(w.mul(1.35).sub(az), .0014).mul(inside(float(.135).sub(d))).mul(front).mul(arm.oneMinus())));
        const t = fract(d.sub(.06).div(.088)).sub(.5).mul(.088), bt = inside(float(.006).sub(length(vec2(p.z, t)))).mul(front).mul(arm.oneMinus()).mul(step(.14, d)); col.assign(mix(col, vec3(.75, .7, .6), bt)); h.addAssign(bt.mul(.002)); seam.assign(max(seam, ln(az.sub(.015), .001).mul(front).mul(arm.oneMinus()).mul(step(.14, d))));
      });
      // every garment: a stitched hem and cuff, a shoulder seam, a rib that ribs
      if (detail) {
        const stitch = max(ln(up.sub(.02), .0011), ln(out.sub(.02), .0011).mul(arm)).mul(ribs.oneMinus()), sh = ln(az.sub(shoulder.sub(.018)), .0013).mul(step(d, .24)).mul(step(d, .3));
        seam.assign(max(seam, max(stitch.mul(.7), sh.mul(.7))));
        const wave = sin(mix(atan(p.z, p.x.add(.02)).mul(95), atan(p.x, y.sub(collar.sub(.14))).mul(38), arm)), clear = smoothstep(.004, .0015, px);
        col.mulAssign(float(1).add(ribs.mul(clear).mul(wave).mul(.16))); h.addAssign(ribs.mul(clear).mul(wave).mul(.0008));
      }
      col.mulAssign(float(1).sub(seam.mul(.42))); h.subAssign(seam.mul(.0016));
    });

    If(bottom.greaterThan(.5), () => {
      const T = tint(1).toVar(), kind = S0.y; col.assign(was.mul(T));
      const lz = az.sub(Z1.w).toVar(), knee = ankle.add(hip).mul(.5), outer = smoothstep(.02, .06, lz);
      If(kind.greaterThan(.5).and(kind.lessThan(1.5)), () => {
        col.assign(camo(p, T, trim, seed, px).mul(lum(was).add(.5)));
      });
      If(kind.greaterThan(1.5).and(kind.lessThan(2.5)), () => { const s = ln(p.x.sub(.005), .011).mul(outer); col.assign(mix(col, trim, s)); });
      If(kind.greaterThan(2.5).and(kind.lessThan(3.5)), () => { col.assign(mix(col, T.mul(.5), .7)); const c = ln(lz, .0014).mul(step(y, hip.sub(.06))); h.addAssign(c.mul(.0022)); col.mulAssign(float(1).add(c.mul(.14))); });
      If(kind.greaterThan(3.5).or(kind.sub(1).abs().lessThan(.5)), () => { const b = inside(float(.07).sub(abs(p.x.sub(.01)))).mul(inside(float(.085).sub(abs(y.sub(knee.add(.13)))))).mul(outer); h.addAssign(b.mul(.005)); const e = ln(y.sub(knee.add(.175)), .002).mul(b); h.subAssign(e.mul(.003)); col.mulAssign(float(1).sub(e.mul(.4))); });
      const hemL = ln(y.sub(ankle.add(.018)), .0012); col.mulAssign(float(1).sub(hemL.mul(.3)));
    });

    const skinHere = float(0).toVar();
    { const kneeY = ankle.add(hip).mul(.5).add(SHORTS), cy = bottom.mul(step(4.5, S0.y)).toVar(), cz = top.mul(arm).mul(step(S0.z, -.5)).toVar();
      skinHere.assign(max(cy.mul(inside(kneeY.sub(y))), cz.mul(inside(az.sub(shoulder.add(SLEEVE))))));
      col.mulAssign(float(1).sub(max(cy.mul(ln(y.sub(kneeY.add(.022)), .0012)), cz.mul(ln(az.sub(shoulder.add(SLEEVE - .02)), .0012))).mul(.35))); }

    /* folds: cloth hangs from the shoulders, creases where a joint bends, and stacks on the shoe */
    if (detail) If(top.add(bottom).add(flag(REG.accent)).greaterThan(.5), () => {
      const soft = select(S0.x.greaterThan(5.5).and(S0.x.lessThan(8.5)).and(top.greaterThan(.5)), .6, 1), elbow = shoulder.add(wrist).mul(.5), knee = ankle.add(hip).mul(.5), lz = az.sub(Z1.w);
      const w1 = mx_noise_float(vec3(p.z.mul(9), y.mul(7), p.x.mul(9)).add(seed.mul(17))).toVar();
      const sleeve = sin(az.mul(105).add(w1.mul(4.5)).add(p.x.mul(24))).mul(bump(az, elbow, .06).mul(.9).add(bump(az, wrist.sub(.07), .05).mul(.7)).add(.22)).mul(arm);
      const hang = sin(p.z.mul(46).mul(sign(p.z).mul(.0).add(1)).add(y.mul(26)).add(w1.mul(5))).mul(.42).add(sin(y.mul(88).add(w1.mul(6)).add(p.z.mul(side).mul(-52))).mul(bump(y, end.add(.12), .09).mul(.85).add(bump(az, .14, .05).mul(bump(d, .2, .1)).mul(.9)))).mul(arm.oneMinus()).mul(step(hip.sub(.1), y));
      const leg = sin(y.mul(82).add(w1.mul(5)).add(lz.mul(30)).add(p.x.mul(18))).mul(bump(y, knee, .07).mul(.75).add(bump(y, ankle.add(.06), .06).mul(1.1)).add(bump(y, hip.sub(.07), .06).mul(.6)).add(.16));
      const f = mix(sleeve.add(hang).mul(top.add(flag(REG.accent)).min(1)), leg, bottom).mul(soft).toVar();
      h.addAssign(f.mul(.0021)); col.mulAssign(float(1).add(f.mul(.085)));
      if (detail > 1) { const g = smoothstep(.0011, .0004, px), wv = sin(p.x.add(p.z).mul(2300)).mul(sin(y.add(p.x.mul(.5)).mul(2300))); col.mulAssign(float(1).add(wv.mul(g).mul(.09))); h.addAssign(wv.mul(g).mul(.00006)); }     // the weave, from arm's length
    });
    If(is(REG.accent), () => { col.assign(tex.mul(tint(3))); if (detail) { const tieOn = step(5.5, S0.x).mul(step(S0.x, 8.5)).mul(step(S0.x.sub(7).abs(), .5).oneMinus()), t = inside(float(.014).add(d.mul(.04)).sub(az)).mul(tieOn); col.assign(mix(col, trim.mul(float(.75).add(step(.5, fract(y.add(p.z).mul(48))).mul(.45))), t)); h.addAssign(t.mul(.003)); } });
    If(skinHere.greaterThan(.01), () => { const s = cellF(SKIN).xyz.mul(tint(5)).mul(mx_noise_float(p.mul(9)).mul(.05).add(.93)); col.assign(mix(col, s, skinHere)); h.mulAssign(skinHere.oneMinus()); });
    If(is(REG.asis), () => { col.assign(tex); });

    If(is(REG.shoe), () => {
      /* a sole you can see the edge of, laces, a toe and a heel */
      const T = tint(4), kind = S3.x, lz = az.sub(Z1.w), train = step(.5, kind).mul(step(kind, 1.5)), upper = tex.mul(T).toVar(), H = mix(float(.017), float(.026), train), sock = step(ankle.add(.012), y);
      col.assign(upper); const paint = step(.5, kind).mul(sock.oneMinus()); col.assign(mix(col, T.mul(.5).mul(lum(tex).mul(.7).add(.65)), paint.mul(.85)));
      if (detail) {
        const sole = inside(H.sub(y)), welt = ln(y.sub(H), .0016), toe = ln(p.x.sub(.155).sub(lz.mul(lz).mul(-14)), .0016).mul(step(y, .07));
        col.assign(mix(col, mix(vec3(.018, .016, .015), vec3(.62, .61, .58), train), sole)); col.mulAssign(float(1).sub(welt.mul(.55))); h.subAssign(welt.mul(.002)); h.addAssign(sole.mul(.0022));
        col.mulAssign(float(1).sub(toe.mul(.35).mul(sock.oneMinus()))); h.subAssign(toe.mul(.0012));
        col.mulAssign(float(1).sub(sole.mul(train).mul(step(.5, fract(p.x.mul(150)))).mul(step(y, .008)).mul(.5)));
        const lace = inside(float(.021).sub(abs(lz))).mul(inside(float(.032).sub(abs(p.x.sub(.093))))).mul(step(.05, y)).mul(sock.oneMinus()), rung = smoothstep(.25, .45, abs(fract(p.x.sub(.061).add(abs(lz).mul(.35)).div(.0128)).sub(.5)));
        col.assign(mix(col, mix(col.mul(.45), mix(vec3(.05), vec3(.7), train), rung), lace)); h.addAssign(lace.mul(rung).mul(.0022));
        const swoosh = ln(y.sub(.045).sub(p.x.sub(.04).mul(.22)), .0055).mul(smoothstep(.02, .03, abs(lz))).mul(inside(float(.05).sub(abs(p.x.sub(.035))))).mul(train); col.assign(mix(col, trim, swoosh));
        const heel = inside(float(-.028).sub(p.x)).mul(step(y, .075)).mul(train); col.assign(mix(col, trim, heel.mul(sole.oneMinus()).mul(sock.oneMinus())));
      }
    });

    If(bare.greaterThan(.5), () => {
      const T = tint(5), G = cellF(SKIN).toVar(), c = tex.toVar();
      if (detail) {
        const F = cellF(FACE), q = p.sub(cellF(ANCHORS + 2).xyz).div(cellF(ANCHORS + 3).xyz).toVar(), dy = y.sub(F.y).toVar(), face = step(-1.75, q.y).mul(step(az, .12)).toVar(), age = S1.w;
        // the scalp the atlas paints for one haircut is wrong for any other: clear it, then draw this one
        const ear = step(cellF(ANCHORS + 3).w, abs(q.z)).mul(step(q.y, .19)).mul(step(-.8, q.y)).mul(step(abs(q.x.add(.1)), .34)), line = hairline(q).toVar(), hairy = max(coverAt(maps.cover, q, S3.w), smoothstep(-.02, .09, line).mul(step(.5, S3.w)).mul(step(.5, abs(S3.w.sub(STYLES.indexOf('spiky') + 1))))).toVar();
        const scalp = smoothstep(.3, .62, hairy.add(mx_noise_float(vec3(q.z.mul(11), q.x.mul(11), q.y.mul(8))).mul(.12))).mul(smoothstep(-.2, -.06, line)).mul(face).mul(ear.oneMinus()).toVar(), mode = S2.w;
        const side = smoothstep(.05, .06, az).mul(smoothstep(-.06, -.03, dy)), clear = max(max(smoothstep(-.42, -.1, line), max(smoothstep(.021, .031, dy), side)), smoothstep(.2, 0, q.x).mul(smoothstep(-1.75, -1.35, q.y))).mul(face).mul(ear.oneMinus()).mul(smoothstep(.021, .031, dy).max(smoothstep(.55, .3, q.x)).max(side)).mul(G.w);
        c.assign(mix(c, G.xyz, max(clear, step(1.5, F.w).mul(max(smoothstep(.0055, .0085, dy), step(2.5, F.w).mul(step(F.z, p.z)).mul(smoothstep(.98, 1.12, length(vec2(p.z.sub(F.z).div(.0145), dy.div(.0085))))).mul(smoothstep(-.075, -.05, dy)))).mul(face).mul(step(.2, q.x)))));
        const grain = mx_noise_float(p.mul(620)).mul(smoothstep(.0022, .0008, px)).toVar(), H = tint(2).mul(.5);
        c.assign(c.mul(T));
        // a fringe is painted into the right brow of leo, yuki and ruth: under other hair both brows are drawn again
        const bt = clamp(az.sub(.013).div(.038), 0, 1), arch = sin(bt.mul(bt.mul(.45).add(.55)).mul(3.1416)).mul(.0042).add(.0108).sub(bt.mul(.001)), bw = mix(float(.0031), float(.0011), bt.mul(bt)), strand = sin(p.z.mul(5200).add(dy.mul(3400).mul(sign(p.z)))).mul(.25).add(.8);
        c.assign(mix(c, H.mul(.55), smoothstep(1.25, .45, abs(dy.sub(arch)).div(bw)).mul(smoothstep(.0105, .017, az)).mul(smoothstep(.053, .047, az)).mul(step(1.5, F.w)).mul(step(.5, q.x)).mul(strand).mul(.82)));
        c.assign(mix(c, H.mul(.62), scalp.mul(select(mode.lessThan(.5), 0, select(mode.lessThan(1.5), .8, float(.6).add(grain.mul(.5)))))));
        // blood in the cheeks, the nose and the ears; a beard's shadow
        const cheek = bump(az, .043, .014).mul(bump(dy, -.036, .015)).add(bump(az, 0, .011).mul(bump(dy, -.043, .012)).mul(.8)).mul(step(.3, q.x)).add(ear.mul(.45).mul(step(-.9, q.y))).mul(face); c.mulAssign(mix(vec3(1), vec3(1.1, .87, .84), cheek.mul(.75)));
        const beard = max(smoothstep(-.052, -.07, dy).mul(smoothstep(-.15, -.118, dy)).mul(smoothstep(-.1, .25, q.x)), bump(dy, -.057, .005).mul(step(az, .024)).mul(step(.6, q.x))).mul(smoothstep(.16, .3, lum(tex).div(max(lum(G.xyz), .02)))).mul(face); c.assign(mix(c, H.mul(.55), beard.mul(S1.z).mul(clamp(grain.mul(1.4).add(.72), 0, 1))));
        // years: lines across the brow, at the eyes, from the nose to the mouth, and bags
        if (detail > 1) {
          const brow = smoothstep(.45, .95, sin(dy.mul(620).add(cos(p.z.mul(55)).mul(1.4)))).mul(bump(dy, .043, .013)).mul(smoothstep(.055, .03, az)), a = clamp(az.sub(.0165).mul(.0125).add(dy.add(.043).mul(-.0275)).div(.000912), 0, 1);
          const fold = length(vec2(az.sub(a.mul(.0125).add(.0165)), dy.add(.043).add(a.mul(.0275)))), nl = smoothstep(.0028, .0004, fold), bag = ln(length(vec2(az.sub(F.z).div(1.5), dy.add(.004))).sub(.0115), .0008).mul(step(dy, -.006));
          const crow = smoothstep(.4, .95, sin(atan(dy, az.sub(.045)).mul(9))).mul(bump(az, .054, .006)).mul(bump(dy, 0, .011)), line2 = brow.mul(.8).add(nl).add(bag.mul(.7)).add(crow.mul(.7)).mul(step(.35, q.x)).mul(face).mul(age);
          c.mulAssign(mix(vec3(1), vec3(.74, .62, .56), line2.min(1))); h.subAssign(line2.mul(.0007)); c.mulAssign(float(1).add(grain.mul(.05))); h.addAssign(grain.mul(.00004));
          // the lid's edge and the lashes: an eye has a line round it
          const e = vec2(az.sub(F.z).div(.0158), dy.sub(.0005).div(.0072)).toVar(), rim = bump(length(e), 1.05, .16).mul(smoothstep(-.7, .5, e.y)).mul(face).mul(step(.5, q.x)); c.mulAssign(float(1).sub(rim.mul(.45)));
        }
        // under hair and hat it is darker
        c.mulAssign(float(1).sub(smoothstep(-.2, -.02, line).mul(scalp.oneMinus()).mul(step(.5, mode)).mul(.28)));
      } else c.assign(c.mul(T));
      col.assign(c);
    });
    If(is(REG.eye), () => {
      const F = cellF(FACE), dy = y.sub(F.y), dz = az.sub(F.z); col.assign(tex.mul(vec3(.84, .8, .77)));
      // shaded by the lid from above and by the corners; one wet spark, on the same side in both eyes
      if (detail) { col.mulAssign(float(1).sub(smoothstep(-.001, .0085, dy).mul(.62))); col.mulAssign(float(1).sub(smoothstep(.007, .013, abs(dz)).mul(.4))); }
      if (detail > 1) { const s = vec2(p.z.sub(sign(p.z).mul(F.z)).add(.0026), dy.sub(.0022)); col.addAssign(vec3(1.5).mul(smoothstep(.0014, .0007, length(s)).mul(step(F.x.sub(.012), p.x)))); }
    });
    If(is(REG.hair), () => {
      const T = tint(2).mul(.5).toVar(), l = lum(tex).mul(2).toVar();
      if (detail) {
        const q = p.sub(cellF(ANCHORS + 2).xyz).div(cellF(ANCHORS + 3).xyz).toVar(), crew = step(1.5, S2.w).toVar();
        // a bun is combed back over the skull; a crew cut is all ends
        const across = atan(q.z, q.y.add(.35)).toVar(), knot = step(q.x, -1.08), comb = mx_noise_float(vec3(mix(across.mul(15), q.y.mul(16), knot), q.x.mul(mix(1.1, 3, knot)), 2)).add(mx_noise_float(vec3(mix(across.mul(44), q.y.mul(40), knot), q.x.mul(2), 4)).mul(.6));
        const s = mix(comb, mx_noise_float(q.mul(vec3(26, 13, 26))).mul(.55).add(mx_noise_float(q.mul(vec3(70, 32, 70))).mul(.7)), crew).toVar();
        l.assign(mix(l.clamp(.15, 2).pow(1.35).mul(.82), float(.72).add(s.mul(.55)), made)); h.addAssign(s.mul(made).mul(.0009));
        const strand = mx_noise_float(vec3(p.z.mul(420), y.mul(26), p.x.mul(420))).mul(smoothstep(.0026, .0009, px)).mul(made.oneMinus()); l.mulAssign(float(1).add(strand.mul(.38))); h.addAssign(strand.mul(.0004));
        // light catches hair in a band across the strands
        const V = normalize(cameraPosition.sub(positionWorld)), N = normalize(vN), D = normalize(vec3(0, -1, 0).add(N.mul(N.y)).add(vec3(.001, 0, 0))), Hf = normalize(V.add(vec3(.25, 1.1, .2))), t = dot(D, Hf), band = max(0, float(1).sub(t.mul(t))).pow(28);
        l.addAssign(band.mul(l).mul(crew.oneMinus()).mul(.4)); l.mulAssign(mix(.62, 1.08, smoothstep(-.9, .7, q.y)));
      }
      col.assign(T.mul(l));
    });
    If(is(REG.kit), () => {
      col.assign(vTint.xyz); if (detail) If(S0.x.sub(7).abs().lessThan(.5).and(y.greaterThan(collar)).and(az.greaterThan(.032).or(abs(y.sub(cellF(FACE).y).add(.075)).greaterThan(.03))), () => { col.assign(camo(p, tint(0), trim, seed, px)); }); metal.assign(step(1, vTint.w));
      if (detail) { const soft = step(.84, vTint.w).mul(metal.oneMinus()), n = mx_noise_float(vec3(p.z.mul(17), p.y.mul(5), p.x.mul(17)).add(seed.mul(7))); col.mulAssign(float(1).add(n.mul(soft).mul(.16))); h.assign(n.mul(soft).mul(.004)); }
    });
    return vec4(col.x.max(0).min(3.9).add(metal.mul(4)), col.y.max(0).min(3.9).add(max(sleeved, legged).mul(4)), col.z.max(0), h);
  })().toVar();
  const metal = step(4, surf.x).toVar(), clad = step(4, surf.y).toVar(), base = vec3(surf.x.sub(metal.mul(4)), surf.y.sub(clad.mul(4)), surf.z);

  const bare = flag(REG.skin), ao = max(vMat.y, clad.mul(.88)).mul(mix(mix(float(1), data.z, .7), float(1), max(max(hair, flag(REG.kit)), bare.mul(vTint.w).mul(.8))));
  // occlusion darkens skin toward red, not grey: light that gets in there has been through skin
  const aoC = mix(vec3(ao), vec3(mix(float(1), ao, .62), ao, ao), bare);
  m.colorNode = vec4(base.mul(mix(vec3(1), aoC, .55)), 1);
  m.aoNode = ao;
  m.metalnessNode = metal;
  // lips and eyes are wet, a nose and a brow shine a little, cloth does not
  const wet = smoothstep(.12, .4, texel.x.div(max(texel.y, .02)).div(1.75).sub(1)).mul(detail ? step(vP.y, cellF(FACE).y) : 1);
  m.roughnessNode = mix(select(is(REG.skin), mix(mix(float(.56), float(.34), wet), float(.86), clad), select(is(REG.hair), .6, select(is(REG.eye), .08, select(is(REG.shoe), .45, select(is(REG.kit), fract(min(vTint.w, 1.99)), .86))))), float(.3), metal);

  const geoN = normalize(vN);
  m.normalNode = Fn(() => {
    const N = normalize(cameraViewMatrix.mul(vec4(geoN, 0)).xyz).toVar();
    N.assign(select(dot(N, normalize(positionView)).greaterThan(.3), N.negate(), N));      // the inside of a bob or a collar: seen from behind it would mirror the sky
    if (!detail) return N;
    // tangent frame from screen derivatives (works for pulled vertices and mirrored islands alike)
    const dp1 = dFdx(positionView).toVar(), dp2 = dFdy(positionView).toVar(), du1 = dFdx(uv).toVar(), du2 = dFdy(uv).toVar();
    const a = cross(dp2, N).toVar(), b = cross(N, dp1).toVar();
    const T = a.mul(du1.x).add(b.mul(du2.x)).toVar(), B = a.mul(du1.y).add(b.mul(du2.y)).toVar();
    const inv = float(1).div(max(dot(T, T), dot(B, B)).max(1e-20).sqrt());
    const plain = max(flag(REG.kit), made), t = data.xy.mul(2).sub(1).mul(plain.oneMinus()).mul(select(is(REG.hair), 1.5, select(is(REG.skin), 1, 1.35))).toVar();
    const z = float(1).sub(dot(t, t)).max(.05).sqrt();
    const M = normalize(T.mul(inv).mul(t.x).sub(B.mul(inv).mul(t.y)).add(N.mul(z))).toVar();
    // and the height the garment drew
    const hx = dFdx(surf.w).clamp(-.004, .004), hy = dFdy(surf.w).clamp(-.004, .004), det = dot(dp1, a).toVar(), g = a.mul(hx).add(b.mul(hy)).mul(sign(det));
    return normalize(abs(det).max(1e-12).mul(M).sub(g.mul(smoothstep(.006, .002, pxOut))));
  })();
  m.receivedShadowPositionNode = positionWorld.add(geoN.mul(.03));      // figure.js: small curved bodies self-shadow in dots without it
  return m;
}
