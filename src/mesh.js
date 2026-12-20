import { interpolateTrack } from "../upstream/stretchystudio/src/renderer/animationEngine.js";
// Displacement is linear in bend. Interpolate once, then apply the quadratic
// strip profile instead of materialising a lattice for every key every frame.
export function meshRows(l,t) {
  if (!l.mesh || !l.tracks.bend?.length || !l.box) return null;
  const bend=interpolateTrack(l.tracks.bend,t);
  if(!bend)return null;
  const {height,y}=l.box;
  const count=Math.min(height,12);
  return Array.from({length:count+1},(_,i)=>[bend*(i/count)**2,y+Math.round(i*height/count)]);
}
export function drawMesh(c, img, rows) {
  for (let i = 1; i < rows.length; i++) {
    const [x, y] = rows[i - 1],
      [u, v] = rows[i],
      shear = (u - x) / (v - y);
    c.save();
    c.transform(1, 0, shear, 1, x - y * shear, 0);
    c.drawImage(img, 0, y, img.width, v - y, 0, y, img.width, v - y);
    c.restore();
  }
}
