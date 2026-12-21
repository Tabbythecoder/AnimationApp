import { describe } from "./browser.js";

export function surface(image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  return canvas.getContext("2d");
}
export function combine(image, mask, op = "destination-in") {
  const c = surface(image);
  c.drawImage(image, 0, 0);
  c.globalCompositeOperation = op;
  c.drawImage(mask, 0, 0);
  return c.canvas;
}
export function region(data, w, h, x, y, tolerance) {
  const visited = new Uint8Array(w * h);
  if (x < 0 || y < 0 || x >= w || y >= h) return visited;
  const start = y * w + x;
  const r = data[4 * start], g = data[4 * start + 1];
  const b = data[4 * start + 2], a = data[4 * start + 3];

  // Mark on discovery so overlapping spans never enqueue a pixel twice.
  function select(i) {
    if (visited[i]) return false;
    const j = 4 * i;
    const match = Math.abs(data[j] - r) <= tolerance && Math.abs(data[j + 1] - g) <= tolerance &&
      Math.abs(data[j + 2] - b) <= tolerance && Math.abs(data[j + 3] - a) <= tolerance;
    visited[i] = match ? 255 : 1;
    return match;
  }
  // Reuse a circular queue of inclusive horizontal ranges. Only pending
  // runs occupy slots, including when the fill spreads along narrow lines.
  let runs = new Uint32Array(64), head = 0, count = 0;
  function extend(i) {
    const row = i - i % w;
    let left = i, right = i;
    while (left > row && select(left - 1)) left--;
    while (right + 1 < row + w && select(right + 1)) right++;
    if (count === runs.length) {
      const larger = new Uint32Array(count * 2);
      larger.set(runs.subarray(head));
      larger.set(runs.subarray(0, head), count - head);
      runs = larger;
      head = 0;
    }
    const tail = (head + count) & (runs.length - 1);
    runs[tail] = left;
    runs[tail + 1] = right;
    count += 2;
    return right;
  }
  function scan(left, right) {
    for (let i = left; i <= right; i++) if (!visited[i] && select(i)) i = extend(i);
  }
  if (select(start)) extend(start);
  while (count) {
    const left = runs[head], right = runs[head + 1];
    head = (head + 2) & (runs.length - 1);
    count -= 2;
    if (left >= w) scan(left - w, right - w);
    if (right + w < visited.length) scan(left + w, right + w);
  }
  return visited;
}
// Sliding max/min over rows then columns. Each sample enters the deque once.
export function morph(data, w, h, r, expand) {
  const tmp = new Uint8Array(w * h), q = new Int32Array(Math.max(w, h));
  function pass(lines, length, stride, step, read, write) {
    for (let line = 0; line < lines; line++) {
      const offset = line * step;
      let head = 0, tail = 0;
      for (let i = 0; i < length + r; i++) {
        while (head < tail && q[head] < i - 2 * r) head++;
        if (i < length) {
          const v = read(offset + i * stride);
          while (head < tail && (expand ? read(offset + q[tail - 1] * stride) <= v : read(offset + q[tail - 1] * stride) >= v)) tail--;
          q[tail++] = i;
        }
        if (i >= r) write(offset + (i - r) * stride, !expand && (i < 2 * r || i >= length) ? 0 : read(offset + q[head] * stride));
      }
    }
  }
  pass(h, w, 1, w, i => data[i * 4 + 3], (i, v) => tmp[i] = v);
  pass(w, h, w, 1, i => tmp[i], (i, v) => { data.fill(255, i * 4, i * 4 + 3); data[i * 4 + 3] = v });
}
export function adjust(mask, name, r) {
  const c = surface(mask), { width: w, height: h } = mask;
  if (name === "Invert") {
    c.fillStyle = "white"; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
  }
  if (name === "Feather") c.filter = "blur(" + r + "px)";
  c.drawImage(mask, 0, 0);

  return c.canvas;
}
export function path(c, points, subtract) {
  if (!points.length) return;
  c.save();
  c.globalCompositeOperation = subtract ? "destination-out" : "source-over";
  c.beginPath();
  c.moveTo(...points[0].slice(0, 2));
  for (let i = 1; i <= points.length; i++) {
    const [x, y, dx = 0, dy = 0] = points[i - 1], [u, v, a = 0, b = 0] = points[i % points.length];
    if(!(dx||dy||a||b))c.lineTo(u,v);else c.bezierCurveTo(x + dx, y + dy, u - a, v - b, u, v);
  }
  c.closePath();
  c.fillStyle = "white"; c.fill();
  c.restore();
}
export function stroke(c,image,tool,from,to,settings){
  const {size,color,offset,subtract}=settings;
  c.save();
  c.globalCompositeOperation=tool==="Eraser"||subtract?"destination-out":"source-over";
  c.lineWidth=size; c.lineCap="round";
  c.strokeStyle=tool==="Paint"?color:"white";
  if(tool==="Clone"){
    const pattern=c.createPattern(image,"no-repeat");
    pattern.setTransform(new DOMMatrix().translate(...offset));
    c.strokeStyle=pattern;
  }
  c.beginPath();c.moveTo(...from);
  c.lineTo(to[0]+(to[0]===from[0]&&to[1]===from[1] ? .001 : 0),to[1]);
  c.stroke();c.restore();
}

// A repair adds its own coverage to the mask. Applying the mask again must
// not erase paint or clone strokes made across the original hole.
export function repair(l,canvas,patch,raw,mask){
  l.original??={src:l.src,box:l.box};
  l.maskPartner=undefined;
  delete l.curve;
  if(raw && patch && mask){
    const repaired=surface(raw);
    repaired.drawImage(raw,0,0);repaired.drawImage(patch,0,0);
    l.maskSource=repaired.canvas.toDataURL();
    const coverage=surface(raw);
    coverage.drawImage(mask,0,0);coverage.drawImage(patch,0,0);
    coverage.globalCompositeOperation="source-in";
    coverage.fillStyle="white";coverage.fillRect(0,0,raw.width,raw.height);
    l.mask=coverage.canvas.toDataURL();
  }
  Object.assign(l,describe(canvas));
}
export function applyMask(l, image, mask, invert = false, sourceUrl) {
  const result = combine(image, mask, invert ? "destination-out" : "destination-in");
  const info=describe(result,!invert);
  l.original ??= { src: l.src, box: l.box };
  l.maskSource = sourceUrl||image.src||image.toDataURL();
  l.mask = (invert ? adjust(mask, "Invert") : mask).toDataURL();
  delete l.selection;
  Object.assign(l, info);
  return result;
}
