import test from "node:test";
import assert from "node:assert/strict";
import { edgeMap, snap, trace, handleHit, editHandle, cleanMask, highlightWhite } from "../src/contours.js";
import { project, layer, key, pose, point, val, preset, validate, appendScene, sceneAt, rig } from "../src/engine.js";
import { rigTemplate, applyRig, gap, velocity, retime, follow, reorder } from "../src/studio.js";
import { checkLocks, solve } from "../src/rigging.js";
import { meshRows } from "../src/mesh.js";
const pixel = (d, i, v) => d.fill(v, i * 4, i * 4 + 4);
const art = (name, x = 50) => ({ ...layer(name, x, 40), src: "data:image/png;base64,AAAA", box: { x: x - 40, y: 20, width: 80, height: 100 } });
test("Magnetic trace follows curved ink and edge snap leaves flat paper unchanged", () => {
  const w = 120, h = 50, data = new Uint8Array(w * h * 4).fill(255);
  const line = x => Math.round(25 + 3 * Math.sin(x / 10));
  for (let x = 0; x < w; x++)data.fill(0, 4 * (line(x) * w + x), 4 * (line(x) * w + x) + 3);
  const map = edgeMap(data, w, h);
  const pts = trace(map, [5, 25], [110, 25], 8, true);
  assert.ok(pts.length > 70);
  assert.ok(pts.every(([x, y]) => Math.floor(y) === line(Math.floor(x))));
  assert.deepEqual(snap(map, [50, 4], 4), [50, 4]);
  assert.ok(Math.abs(snap(map, [50, 25], 7)[1] - line(50)) < 2);
});
test("Move anchors and either tangent without drifting the anchor", () => {
  const points = [[5, 6, 4, 1], [16, 16]];
  const hit = handleHit(points, [1, 5], 1);
  editHandle(points, hit, [0, 9]); assert.deepEqual(points[0], [5, 6, 5, -3]);
  editHandle(points, handleHit(points, [5, 6], 1), [8, 9]);
  assert.deepEqual(points[0], [8, 9, 5, -3]);
});
test("Remove islands, keep exterior, fill only small holes, mark bright rims", () => {
  const w = 11, d = new Uint8Array(w * w * 4);
  for (let y = 2; y < 9; y++)for (let x = 2; x < 9; x++)pixel(d, y * w + x, 255);
  pixel(d, 60, 0); pixel(d, 0, 255);
  cleanMask(d, w, w, 2);
  assert.equal(d[3], 0); assert.equal(d[60 * 4 + 3], 255);
  assert.equal(highlightWhite(d, w, w), 24);
  assert.equal(d[60 * 4 + 1], 255);
});
test("Contact and separated masks around a joint", () => {
  const a = new Uint8Array(100 * 4), b = a.slice();
  pixel(a, 12, 255); pixel(b, 13, 255);
  assert.equal(gap(a, b, 10, 10), false);
  pixel(b, 13, 0); pixel(b, 18, 255); assert.equal(gap(a, b, 10, 10), true);
  assert.equal(gap(new Uint8Array(400), new Uint8Array(400), 10, 10), null);
});
test("Saved rig scales pivots for resized art, preserves links and constraints", () => {
  const p = project(), bone = layer("Neck", 120, 70), head = art("Head");
  head.parent = bone.id; head.limits = [-20, 20]; p.layers = [head, bone];
  const template = JSON.parse(JSON.stringify(rigTemplate(p, p.layers)));
  const target = art("Head 2", 120); target.box.height = 200;
  const q = project(); q.layers = [target]; applyRig(q, template, [target]); validate(q);
  assert.equal(q.layers[1].id, target.parent);
  assert.deepEqual([target.px, target.py], [120, 60]);
  key(target, 0, "rotation", 70); key(target, 100, "rotation", -60);
  assert.equal(val(target, 0, "rotation"), 20); assert.equal(val(target, 100, "rotation"), -20);
  solve(q, target, 0, [130, 72]); validate(q);
});
test("Safe transform prevents mesh and freezes scale through interpolation", () => {
  const p = project(); const n = art("Arm"); p.layers = [n];
  key(n, 0, "scale", 90); key(n, 200, "scale", 125);
  n.safe = { scale: 97 }; n.limits = [-10, 10]; n.shapeLock = true;
  assert.equal(val(n, 150, "scale"), 97);
  const q = structuredClone(p); q.layers[0].mesh = true;
  assert.throws(() => checkLocks(p, q));
  assert.equal(meshRows(n, 150), null);
});
test("All presets generate editable values within the timeline", () => {
  for (const type of ["Hair", "Blink", "Breath", "Beat", "Cloth", "Head", "Hand", "Tear", "Sweat", "Pan", "Zoom", "Parallax", "Anticipation", "Follow-through"]) {
    const p = project(300, 300), a = art("front"), b = art("back"); p.layers = [a, b];
    preset(p, a, 500, type); validate(p);
    const n = type === "Zoom" || type === "Pan" ? p.camera : a;
    const track = Object.values(n.tracks)[0];
    assert.ok(track && track.length >= 2, type);
    assert.ok(track.some(k => k.value !== track[0].value), type);
    assert.ok(track.every(k => k.time <= p.duration && k.time >= 500));
    if (type === "Parallax") assert.ok(Math.abs(val(a, 2100, "x")) > Math.abs(val(b, 2100, "x")));
    const channel = Object.keys(n.tracks)[0]; key(n, 500, channel, 25); assert.equal(val(n, 500, channel), 25);
  }
});
test("Velocity, parent-follow delay, secondary amplitude and grouped retime", () => {
  const p = project(), a = art("Arm"), b = art("Hand"); b.parent = a.id; p.layers = [a, b];
  key(a, 0, "rotation", 0, [.33, 0, .67, 1]); key(a, 1000, "rotation", 40);
  assert.ok(velocity(a, 500, "rotation") > velocity(a, 20, "rotation"));
  assert.ok(Math.abs(val(a, 500, "rotation") - 20) < .01);
  follow(p, [b], 0, 100, .5); assert.equal(val(b, 1100, "rotation"), 20);
  const selected = new Map([[a.id, new Set([1000])], [b.id, new Set([1100])]]);
  retime(p, selected, 100, false); validate(p);
  assert.equal(a.tracks.rotation.at(-1).time, 1100); assert.equal(b.tracks.rotation.at(-1).time, 1200);
  assert.ok(point(pose(p, b, 300).m, b.px, b.py).every(Number.isFinite));
  retime(p, new Map([[a.id, new Set([1100])]]), 0, true); assert.equal(a.tracks.rotation.length, 1);
});
test("Storyboard reorders scene-local keys, notes and visibility; rig stays inside scene", () => {
  const p = project(200, 200), q = project(200, 200);
  const face = art("face"); p.layers = [face]; q.layers = [art("Background")]; p.note = "Opening"; q.note = "End"; q.duration = 1000;
  key(face, 200, "x", 10); appendScene(p, q); reorder(p, 0, 1); validate(p);
  assert.equal(sceneAt(p, 0).note, "End"); assert.equal(sceneAt(p, 1100).note, "Opening");
  assert.equal(face.tracks.x[0].time, 1200);
  rig(p, 1200); validate(p);
  assert.equal(pose(p, face, 100).alpha, 0); assert.equal(pose(p, face, 1200).alpha, 1);
});
import { diskArchive } from "../src/desktop-archive.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
test("Recovery after reopening storage, rolling history and independent library", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "studio-history-"));
  try {
    const put = diskArchive(root);
    const p = project(); p.layers = [art("face")];
    const key = await put({ store: "library", op: "add", value: rigTemplate(p, p.layers) });
    for (let i = 0; i < 22; i++)await put({ store: "history", op: "add", value: { p, t: i } });
    const reopened = diskArchive(root);
    const keys = await reopened({ store: "history", op: "keys" });
    assert.equal(keys.length, 20);
    const saved = await reopened({ store: "history", op: "get", value: keys.at(-1) });
    assert.equal(saved.t, 21);
    assert.deepEqual(validate(saved.p), p);
    assert.deepEqual(await reopened({ store: "library", op: "get", value: key }), JSON.parse(JSON.stringify(rigTemplate(p, p.layers))));
    await assert.rejects(reopened({ store: "library", op: "get", value: "../scene.json" }));
    await reopened({ store: "library", op: "delete", value: key });
    assert.deepEqual(await reopened({ store: "library", op: "keys" }), []);
  } finally { await fs.rm(root, { force: true, recursive: true }) }
});

import {contour,checkPath,flatten} from "../src/outline.js";
test("Pixel contours preserve corners on narrow, concave and edge-touching regions",()=>{
  const outline=rows=>contour(Uint8Array.from(rows.join(""),x=>+x*255),rows[0].length,rows.length);
  assert.deepEqual(outline(["1111","1111"]),[[0,0],[4,0],[4,2],[0,2]]);
  assert.deepEqual(outline(["010","010","011"]),[[1,0],[2,0],[2,2],[3,2],[3,3],[1,3]]);
  assert.deepEqual(outline(["10","01"]),[[0,0],[1,0],[1,1],[0,1]]);
  assert.throws(()=>checkPath([[0,0],[1,2],[3,NaN]]));
  assert.ok(flatten([[0,0,0,10],[10,0],[0,20]]).some(([x,y])=>x>0&&x<10&&y>1));
});
