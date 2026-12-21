import {ffmpeg} from "./media.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { analyse } from "./rhythm.js";
const exec = promisify(execFile);
export async function soundtrack(file) {
  const convert = async (args) => {
    const opts = { windowsHide: true, encoding: "buffer", maxBuffer: 32 * 1024 * 1024 };
    return (
      await exec(
        ffmpeg(),
        [
          "-v",
          "error",
          "-i",
          path.resolve(file),
          "-vn",
          "-t",
          "600",
          ...args,
          "pipe:1",
        ],
        opts,
      )
    ).stdout;
  };
  const pcm = await convert(["-ac", "1", "-ar", "8000", "-f", "s16le"]);
  const src = await convert([
    "-ac",
    "2",
    "-ar",
    "44100",
    "-b:a",
    "192k",
    "-f",
    "mp3",
  ]);
  const samples = Float32Array.from(
    new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2),
    (x) => x / 32768,
  );
  return {
    name: path.basename(file),
    src: "data:audio/mpeg;base64," + src.toString("base64"),
    ...analyse(samples, 8000),
  };
}
