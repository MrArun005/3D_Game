/**
 * One copy of the city, not two (2026-12-24, an iPhone 15: "Graphics device
 * disconnected"). three keeps every shape in the page's memory after the
 * graphics device has its own copy. On a computer nobody notices; a phone
 * closes the page or takes the device away. With `letGo(renderer)` called, the
 * arrays of shapes marked `onceOnly(geometry)` are dropped as soon as they have
 * been handed over. Only for shapes nobody reads, bends or merges afterwards:
 * the city's own buildings and the railway, which say so where they are made.
 */
let on = false;

export function letGo(renderer) {
  const backend = renderer?.backend; if (!backend || on) return on;
  for (const name of ['createAttribute', 'createIndexAttribute']) {
    const make = backend[name]; if (typeof make !== 'function') return false;
    backend[name] = function (attribute, ...rest) {
      const r = make.call(this, attribute, ...rest);
      if (attribute.onceOnly) attribute.array = new attribute.array.constructor(0);      // count, item size and kind stay: that is all a draw asks for
      return r;
    };
  }
  return (on = true);
}

export function onceOnly(geometry) {
  if (!on || !geometry?.attributes?.position) return geometry;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();      // while there is something to measure
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  for (const a of [...Object.values(geometry.attributes), geometry.index]) if (a?.isBufferAttribute && !a.isInstancedBufferAttribute) a.onceOnly = true;
  return geometry;
}
