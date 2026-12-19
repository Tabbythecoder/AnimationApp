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
  const visited = new Uint8Array(w * h), queue = new Int32Array(w * h);
  if (x < 0 || y < 0 || x >= w || y >= h) return visited;
  const start = y * w + x;
  let tail = 0;
  function visit(i) {
    if (visited[i]) return;
    let diff = 0;
    for (let k = 0; k < 4; k++) diff = Math.max(diff, Math.abs(data[4 * i + k] - data[4 * start + k]));
    visited[i] = diff <= tolerance ? 255 : 1;
    if (visited[i] === 255) queue[tail++] = i;
  }
  visit(start);
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    if (i % w) visit(i - 1);
    if (i % w < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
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
