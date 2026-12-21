import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  project,
  key,
  val,
  pose,
  inverse,
  point,
  preset,
  validate,
} from "./src/engine.js";
test("Stretchy keys, update and step", () => {
  const l = layer("face", 1, 1);
  key(l, 100, "x", 50);
  key(l, 0, "x", 10, "linear");
  assert.equal(val(l, 50, "x"), 30);
  key(l, 0, "x", 20, "stepped");
  assert.equal(val(l, 50, "x"), 20);
});
test("parent rotation preserves joint and child radius", () => {
  const p = project(),
    a = layer("bone", 10, 10),
    b = layer("child", 20, 10);
  b.parent = a.id;
  p.layers.push(a, b);
  key(a, 0, "rotation", 90);
  const m = pose(p, b, 0).m;
  assert.ok(
    Math.abs(point(m, 20, 10)[0] - 10) < 1e-9 &&
    Math.abs(point(m, 20, 10)[1] - 20) < 1e-9,
  );
  assert.deepEqual(point(inverse(m), 10, 20).map(Math.round), [20, 10]);
  a.parent = b.id;
  assert.throws(() => validate(p));
});
test("pulse and blink", () => {
  const p = project(),
    l = p.camera;
  preset(p, l, 0, "Beat", 120);
  assert.ok(val(l, 250, "y") < 0);
  assert.equal(val(l, 500, "y"), 0);
  preset(p, l, 0, "Blink");
  assert.equal(val(l, 75, "opacity"), 0);
});

import { region, morph } from "./src/masks.js";
import { solve, checkLocks, warning } from "./src/rigging.js";
test("Wand respects connectivity, tolerance and alpha", () => {
  const pixels = Uint8Array.from([10, 12, 45, 10, 10, 10].flatMap((v, i) => [v, v, v, i === 4 ? 0 : 255]));
  const result = region(pixels, 3, 2, 0, 0, 2);
  assert.deepEqual(Array.from(result, a => a === 255), [true, true, false, true, false, false]);
});
test("Expand then contract a one-pixel mask", () => {
  const pixels = new Uint8Array(7 * 7 * 4);
  pixels[24 * 4 + 3] = 255;
  morph(pixels, 7, 7, 2, true);
  const count = () => pixels.filter((v, i) => i % 4 === 3 && v).length;
  assert.equal(count(), 25);
  morph(pixels, 7, 7, 2, false);
  assert.equal(count(), 1);
  assert.equal(pixels[99], 255);
});
test("IK reaches target and respects locked joints", () => {
  const p = project(80, 80);
  const [a, b, c] = p.layers = [layer("Shoulder", 10, 10), layer("Elbow", 30, 10), layer("Wrist", 50, 10)];
  b.parent = a.id; c.parent = b.id;
  solve(p, c, 0, [30, 30]);
  assert.deepEqual(point(pose(p, c, 0).m, c.px, c.py).map(Math.round), [30, 30]);
  b.locked = true;
  assert.throws(() => solve(p, c, 0, [20, 20]), /Unlock/);
  b.shapeLock = true; b.locked = false;
  const before = structuredClone(p);
  key(b, 0, "scale", 125);
  assert.throws(() => checkLocks(before, p), /Shape/);
  key(c, 0, "x", 15);
  assert.ok(warning(p, c, 0));
});

test("Wand scanlines preserve every selected, rejected and unseen pixel", () => {
  // Independent four-neighbour reference, including the rejected boundary.
  function reference(data, w, h, start, tolerance) {
    const seen = new Uint8Array(w*h), todo = [start];
    while (todo.length) {
      const i = todo.pop();
      if (seen[i]) continue;
      const matches = [0,1,2,3].every(k => Math.abs(data[4*i+k]-data[4*start+k]) <= tolerance);
      seen[i] = matches ? 255 : 1;
      if (!matches) continue;
      if (i%w) todo.push(i-1);
      if (i%w+1<w) todo.push(i+1);
      if (i>=w) todo.push(i-w);
      if (i+w<seen.length) todo.push(i+w);
    }
    return seen;
  }
  for (const [w,h] of [[1,1],[1,97],[120,1],[23,29],[513,43]]) {
    const data = new Uint8ClampedArray(4*w*h);
    // Alternating solid and perforated rows force queue growth after wrapping.
    for (let i=0;i<w*h;i++) {
      data[4*i] = Math.floor(i/w)%2 && i%2 ? 240 : i%21;
      data[4*i+3] = i%19 ? 255 : 132;
    }
    for (const start of [0,w-1,Math.floor(w*h/2),w*h-1]) {
      for (const tolerance of [0,12,128,255]) {
        assert.deepEqual(region(data,w,h,start%w,Math.floor(start/w),tolerance),
          reference(data,w,h,start,tolerance));
      }
    }
    assert.deepEqual(region(data,w,h,-1,0,10),new Uint8Array(w*h));
  }
});
