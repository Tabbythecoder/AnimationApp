// Native Buffer.compare can skip long rows of transparent black. Browser
// arrays and transparent pixels with hidden colour still use the alpha scan.
const zeros=typeof Buffer==="undefined"?null:Buffer.alloc(65536);

// Bounds cover every non-zero sample, including the soft edge of a feathered mask.
// Ignore RGB behind transparent pixels. An empty mask has no bounds.
export function alphaBounds(data, width, height, stride=4*width) {
  let left = width, right = -1, top = height, bottom = -1;
  const row=4*width;
  const fast=zeros && row>=2048 && row<=zeros.length && Buffer.isBuffer(data);
  for (let y = 0; y < height; y++) {
    const start = y * stride + 3;
    if(fast && !data[start] && data.compare(zeros,0,row,start-3,start-3+row)===0)continue;
    let x = 0;
    while (x < width && !data[start + 4 * x]) x++;
    if (x === width) continue;
    if (x < left) left = x;
    if (y < top) top = y;
    bottom = y;
    let end = width - 1;
    while (end > x && !data[start + 4 * end]) end--;
    if (end > right) right = end;
  }
  if (right < 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

// Share the immutable data URLs across undo revisions. Structured clone otherwise
// serializes each copy of a PNG on every single pen or transform edit.
export function copyState(value) {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(copyState);
  const out = { ...value };
  for (const k of Object.keys(out))
    if (out[k] && typeof out[k] === "object") out[k] = copyState(out[k]);
  return out;
}
