// Bounds cover every non-zero sample, including the soft edge of a feathered mask.
// Ignore RGB behind transparent pixels. An empty mask has no bounds.
export function alphaBounds(data, width, height) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    const start = y * width * 4 + 3;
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
