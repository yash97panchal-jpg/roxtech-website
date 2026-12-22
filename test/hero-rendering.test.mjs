import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

test('binary animation caches glyph rasterization, continues painting, and pauses when hidden', () => {
  let rasterizations = 0, blits = 0, next = 0, visibility, intersect;
  const callbacks = new Map();
  const ctx = {
    setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {},
    fillText() { rasterizations++; }, drawImage() { blits++; },
  };
  const canvas = { getContext: () => ctx, getBoundingClientRect: () => ({ width: 390, height: 460 }) };
  const stage = { querySelector: () => null, getBoundingClientRect: canvas.getBoundingClientRect };
  const scene = { closest: () => stage, querySelectorAll: () => [], style: { setProperty() {} }, addEventListener() {} };
  stage.addEventListener = () => {};
  const doc = {
    hidden: false,
    getElementById: id => id === 'scene3d' ? scene : canvas,
    createElement: () => ({ getContext: () => ctx }),
    addEventListener: (event, fn) => { if (event === 'visibilitychange') visibility = fn; },
  };
  const window = { devicePixelRatio: 2, matchMedia: query => ({ matches: query.includes('max-width') }), addEventListener() {}, IntersectionObserver: true };
  const context = {
    document: doc, window,
    requestAnimationFrame(fn) { callbacks.set(++next, fn); return next; },
    cancelAnimationFrame(id) { callbacks.delete(id); },
    IntersectionObserver: class { constructor(fn) { intersect = fn; } observe() {} },
  };
  vm.runInNewContext(readFileSync(new URL('../public/assets/hero3d.js', import.meta.url), 'utf8'), context);
  function paint(time) {
    const frame = [...callbacks.values()];
    callbacks.clear();
    frame.forEach(fn => fn(time));
  }
  for (let i = 1; i <= 100; i++) paint(i * 34);
  assert.ok(blits > 10000, 'visible matrix keeps rendering');
  assert.ok(rasterizations < blits / 50, 'reuses rasterized glyphs instead of regenerating most glyphs');
  doc.hidden = true;
  visibility();
  const paused = blits;
  paint(3500);
  assert.equal(blits, paused);
  doc.hidden = false;
  visibility();
  paint(3600);
  assert.ok(blits > paused);
  intersect([{ isIntersecting: false }]);
  const outside = blits;
  paint(3700);
  assert.equal(blits, outside);
});
