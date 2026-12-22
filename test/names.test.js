/* Every name the game uses exists (2026-12-22). A name that is declared in another function only fails when that line runs, and
   main.js runs in no other test: a stray `params` switched off the street people for everybody, with one warning in the console. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseAst } from 'rollup/parseAst';

const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), ...`window document location navigator localStorage sessionStorage history screen self parent top frames
 requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback addEventListener removeEventListener dispatchEvent getComputedStyle matchMedia innerWidth innerHeight devicePixelRatio
 Image Audio AudioContext webkitAudioContext OfflineAudioContext AudioWorkletNode HTMLElement HTMLCanvasElement HTMLImageElement OffscreenCanvas ImageData Path2D createImageBitmap MediaRecorder MediaStream
 SpeechSynthesisUtterance speechSynthesis KeyboardEvent MouseEvent PointerEvent TouchEvent MutationObserver ResizeObserver IntersectionObserver CustomEvent Worker FileReader XMLHttpRequest DOMParser FontFace
 confirm prompt alert open close focus scrollTo caches indexedDB Element Node GPUBufferUsage GPUTextureUsage GPUShaderStage postMessage onmessage importScripts arguments undefined`.split(/\s+/)]);

export function strays(code) {
  const out = [], bind = (p, s) => { if (!p) return; if (p.type === 'Identifier') s.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => bind(q.value ?? q.argument, s)); else if (p.type === 'ArrayPattern') p.elements.forEach((q) => bind(q, s)); else if (p.type === 'AssignmentPattern') bind(p.left, s); else if (p.type === 'RestElement') bind(p.argument, s); };
  const kids = (n) => Object.entries(n).flatMap(([k, v]) => (k === 'type' ? [] : Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
  const isFn = (n) => /Function/.test(n.type);
  const vars = (n, s) => { for (const k of kids(n)) { if (k.type === 'VariableDeclaration' && k.kind === 'var') k.declarations.forEach((d) => bind(d.id, s)); if (!isFn(k)) vars(k, s); } };      // var climbs to its function
  const lets = (list, s) => { for (let n of list) { if (/^Export/.test(n?.type) && n.declaration) n = n.declaration; if (n?.type === 'VariableDeclaration') n.declarations.forEach((d) => bind(d.id, s)); else if (/(Function|Class)Declaration/.test(n?.type) && n.id) s.add(n.id.name); else if (n?.type === 'ImportDeclaration') n.specifiers.forEach((q) => s.add(q.local.name)); } };
  const walk = (n, S) => {
    if (!n) return;
    if (n.type === 'Identifier') { if (!KNOWN.has(n.name) && !S.some((s) => s.has(n.name))) out.push(n.name); return; }
    const s = new Set(), T = [...S, s];
    if (isFn(n)) { n.params.forEach((p) => bind(p, s)); if (n.id) s.add(n.id.name); vars(n.body, s); n.params.forEach((p) => walk(p, T)); walk(n.body, T); return; }
    if (n.type === 'MemberExpression') { walk(n.object, S); if (n.computed) walk(n.property, S); return; }
    if (n.type === 'Property' || n.type === 'PropertyDefinition' || n.type === 'MethodDefinition') { if (n.computed) walk(n.key, S); walk(n.value, S); return; }
    if (/^(Import|ExportAll|MetaProperty|Break|Continue)/.test(n.type) && n.type !== 'ImportExpression') return;
    if (n.type === 'ExportNamedDeclaration') { walk(n.declaration, S); return; }
    if (n.type === 'LabeledStatement') { walk(n.body, S); return; }
    if (/^Class/.test(n.type) && n.id) s.add(n.id.name);
    if (n.type === 'Program' || n.type === 'BlockStatement' || n.type === 'StaticBlock') { lets(n.body, s); if (n.type !== 'BlockStatement') vars(n, s); }
    if (/^For/.test(n.type)) lets([n.init ?? n.left], s);
    if (n.type === 'SwitchStatement') lets(n.cases.flatMap((c) => c.consequent), s);
    if (n.type === 'CatchClause') bind(n.param, s);
    kids(n).forEach((k) => walk(k, T));
  };
  walk(parseAst(code), []);
  return [...new Set(out)];
}

test('the check itself sees a name from another function', () => {
  assert.deepEqual(strays('function a() { const params = 1; return params; } function b({ x = 2, ...r }, [y]) { for (const i of r) y(i, x); return params; }'), ['params']);
});

test('every name used in src/ is declared, imported or the browser\'s', () => {
  const bad = [];
  for (const f of readdirSync('src', { recursive: true })) if (f.endsWith('.js')) for (const n of strays(readFileSync(`src/${f}`, 'utf8'))) bad.push(`src/${f}: ${n}`);
  assert.deepEqual(bad, []);
});
