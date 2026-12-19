import { key, val } from "./engine.js";
export function analyse(samples, rate) {
  const hop = Math.round(rate * 0.02),
    wave = [],
    beats = [];
  let avg = 0,
    last = -200;
  for (let i = 0; i < samples.length; i += hop) {
    let energy = 0;
    for (let j = i; j < Math.min(i + hop, samples.length); j++)
      energy += samples[j] ** 2;
    const amp = Math.sqrt(energy / hop),
      time = wave.length * 20;
    wave.push(Math.min(255, Math.round(amp * 450)));
    if (amp > Math.max(0.025, avg * 1.8) && time - last >= 180) {
      beats.push(time);
      last = time;
    }
    avg = 0.82 * avg + 0.18 * amp;
  }
  return { wave, beats };
}
export function syncBeats(p, l) {
  const beats = p.audio?.beats.filter((t) => t < p.duration);
  if (!beats?.length) throw Error("No strong onsets in this scene");
  const y = val(l, 0, "y");
  for (const t of beats) {
    key(l, Math.max(0, t - 50), "y", y);
    key(l, t, "y", y - p.h * 0.018);
    key(l, Math.min(t + 120, p.duration), "y", y);
  }
}
