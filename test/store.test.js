import test from 'node:test';
import assert from 'node:assert/strict';

test('blocked storage falls back to memory', async () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  const s = await import('../site/store.js?blocked');
  assert.equal(s.persistent, false);
  s.save({ streak: 1 }); s.save({ play: 2 }); assert.deepEqual(s.load(), { streak: 1, play: 2 });
});
test('working storage persists; corrupt data is ignored; a full disk degrades', async () => {
  const m = new Map(); let full = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k), setItem: (k, v) => { if (full) throw new Error('quota'); m.set(k, v); } } });
  const s = await import('../site/store.js?ok');
  assert.equal(s.persistent, true); s.save({ a: 1 }); assert.deepEqual(s.load(), { a: 1 });
  m.set('beat-the-epigrapher:v1', '{oops'); assert.deepEqual(s.load(), {});
  s.save({ a: 1 }); full = true; s.save({ b: 2 }); assert.equal(s.persistent, false); assert.deepEqual(s.load(), { a: 1, b: 2 });
});
