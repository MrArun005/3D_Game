/** `localStorage` for a test file whose `saved = {...}` stands for another browser: a new object is a new storage, which the save opens anew. */
export function pageStorage(saved) {
  const made = new WeakMap();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() {
    const m = saved(); if (!made.has(m)) made.set(m, { get length() { return Object.keys(m).length; }, key: (i) => Object.keys(m)[i] ?? null, getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } });
    return made.get(m);
  } });
}
