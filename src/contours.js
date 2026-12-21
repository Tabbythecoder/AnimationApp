// Alpha-aware luma, with transparent pixels treated as paper.
export function edgeMap(data, w, h) {
  const gray = new Uint8Array(w * h), ink = new Uint8Array(w * h), edge = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const j = 4 * i;
    gray[i] = 255 - (255 - (data[j] * .299 + data[j + 1] * .587 + data[j + 2] * .114)) * data[j + 3] / 255;
  }
  for (let y = 0; y < h; y++)for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const a = gray[x ? i - 1 : i], b = gray[x < w - 1 ? i + 1 : i], c = gray[y ? i - w : i], d = gray[y < h - 1 ? i + w : i];
    const contrast = Math.max(a, b, c, d, gray[i]) - Math.min(a, b, c, d, gray[i]);
    edge[i] = contrast;
    ink[i] = (255 - gray[i]) * .72 + contrast * .28;
  }
  return { ink, edge, w, h };
}
export function snap(map, pt, r, magnetic = false, sensitivity = 50) {
  const [x, y] = pt, { w, h } = map;
  if(map.tile){
    const tile=map.tile(x,y);
    if(!tile)return pt;
    const local=snap(tile.map,[x-tile.x,y-tile.y],r,magnetic,sensitivity);
    return [local[0]+tile.x,local[1]+tile.y];
  }
  let best = 0, result = pt;
  const scores=magnetic?map.ink:map.edge;
  const threshold=(100-sensitivity)*.8,falloff=(195-sensitivity)/r;
  for (let v = Math.max(0, Math.floor(y - r)); v < Math.min(h, y + r); v++)
    for (let u = Math.max(0, Math.floor(x - r)); u < Math.min(w, x + r); u++) {
      const strength=scores[v*w+u]-threshold;
      if(strength<=best)continue;
      const distance2=(x-u-.5)**2+(y-v-.5)**2;
      if(distance2>r*r)continue;
      const score=strength-Math.sqrt(distance2)*falloff;
      if (score > best) { best = score; result = [u + .5, v + .5] }
    }
  return result;
}
export function trace(map, from, to, r, magnetic, sensitivity) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const points = [];
  for (let i = 1; i <= count; i++) {
    const pt = snap(map, [from[0] + dx * i / count, from[1] + dy * i / count], r, magnetic, sensitivity);
    const prev = points.at(-1);
    if (!prev || pt[0] !== prev[0] || pt[1] !== prev[1]) points.push(pt);
  }
  return points;
}
// Classify connected components before mutation. Exterior background is never a hole.
export function cleanMask(data, w, h, limit) {
  const visited = new Uint8Array(w * h), queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (visited[start]) continue;
    const filled = data[start * 4 + 3] >= 128;
    let size = 1, outer = false;
    queue[0] = start; visited[start] = 1;
    function add(i) {
      if (!visited[i] && (data[4 * i + 3] >= 128) === filled) { visited[i] = 1; queue[size++] = i }
    }
    for (let j = 0; j < size; j++) {
      const i = queue[j], x = i % w;
      if (!x || x === w - 1 || i < w || i >= w * (h - 1)) outer = true;
      if (x) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (i >= w) add(i - w);
      if (i < w * (h - 1)) add(i + w);
    }
    if (size <= limit && (filled || !outer))
      for (let j = 0; j < size; j++)data.fill(filled ? 0 : 255, 4 * queue[j], 4 * queue[j] + 4);
  }
}
export function highlightWhite(data, w, h) {
  let count = 0;
  for (let i = 0; i < w * h; i++) {
    const j = 4 * i;
    if (data[j + 3] < 32 || Math.min(data[j], data[j + 1], data[j + 2]) < 230) continue;
    if (!(i % w) || i % w === w - 1 || i < w || i >= w * (h - 1) || [i - 1, i + 1, i - w, i + w].some(n => data[n * 4 + 3] < 128)) {
      data[j] = 255; data[j + 1] = 0; data[j + 2] = 90; count++;
    }
  }
  return count;
}
export function handleHit(points, pt, r) {
  let hit;
  points.forEach(([x, y, a = 0, b = 0], i) => {
    for (const side of [0, -1, 1]) {
      const d = Math.hypot(pt[0] - x - a * side, pt[1] - y - b * side);
      if (d < r) { r = d; hit = { i, side } }
    }
  });
  return hit;
}
export function editHandle(points, hit, pt) {
  const p = points[hit.i];
  if (hit.side) {
    p[2] = (pt[0] - p[0]) * hit.side; p[3] = (pt[1] - p[1]) * hit.side;
  } else[p[0], p[1]] = pt;
}
