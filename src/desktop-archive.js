import fs from "node:fs/promises";
import path from "node:path";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";

const compress = promisify(gzip), expand = promisify(gunzip);
const entry = /^\d{13}-[0-9a-f-]{36}\.json\.gz$/;
export function diskArchive(root) {
  let tail = Promise.resolve(), last = 0;
  async function processEntry({ store, op, value }) {
    if (!["history", "library", "vfx"].includes(store)) throw Error("Invalid store");
    const dir = path.join(root, store);
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const list = async () => (await fs.readdir(dir)).filter(k => entry.test(k)).sort();
    if (op === "keys") return list();
    if (op === "add") {
      last = Math.max(Date.now(), last + 1);
      const key = last + "-" + randomUUID() + ".json.gz";
      const dest = path.join(dir, key), tmp = dest + ".tmp";
      try {
        await fs.writeFile(tmp, await compress(JSON.stringify(value), { level: 1 }), { flag: "wx", mode: 0o600 });
        await fs.rename(tmp, dest);
      } finally { await fs.rm(tmp, { force: true }) }
      if (store === "history") for (const old of (await list()).slice(0, -20)) await fs.rm(path.join(dir, old));
      return key;
    }
    if (typeof value !== "string" || !entry.test(value)) throw Error("Invalid entry");
    const file = path.join(dir, value);
    if (op === "get") return JSON.parse((await expand(await fs.readFile(file))).toString());
    if (op === "delete") return fs.rm(file);
    throw Error("Unknown storage operation");
  }
  return args => {
    const result = tail.then(() => processEntry(args));
    tail = result.catch(() => { });
    return result;
  };
}
