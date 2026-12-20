import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const appRoot = path.dirname(import.meta.dirname);
export const liveRoot = appRoot === "/usr/lib/animationapp"
  ? path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state"), "animationapp", "live")
  : path.join(
  process.env.APPIMAGE && process.env.APPDIR
    ? path.dirname(path.dirname(process.env.APPIMAGE))
    : process.env.MOTION_MANGA_ROOT || appRoot,
  "work",
  "live",
);
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export async function put(file, value) {
  const tmp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    await fs.writeFile(tmp, JSON.stringify(value), { flag: "wx", mode: 0o600 });
    await fs.rename(tmp, file);
  } finally {
    await fs.rm(tmp, { force: true });
  }
}
export async function localStore(root = liveRoot) {
  const id = crypto.randomUUID(),
    dir = path.join(root, id);
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  await fs.mkdir(dir, { mode: 0o700 });
  return {
    id,
    async next() {
      const file = (await fs.readdir(dir)).find(
        (f) => f.endsWith(".req") && uuid.test(f.slice(0, -4)),
      );
      if (!file) return null;
      const full = path.join(dir, file);
      if (!(await fs.lstat(full)).isFile()) throw Error("Invalid command file");
      const raw = await fs.readFile(full, "utf8");
      await fs.unlink(full);
      return { id: file.slice(0, -4), raw };
    },
    async write(name, data) {
      if (
        name !== "heartbeat" &&
        !(name.endsWith(".res") && uuid.test(name.slice(0, -4)))
      )
        throw Error("Invalid response");
      await put(path.join(dir, name), data);
    },
    async close() {
      await fs.rm(dir, { recursive: true, force: true });
    },
  };
}
