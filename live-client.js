import {validate} from "./engine.js";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { spawnSync } from "node:child_process";
import { liveRoot, uuid, put } from "./live-store.js";
import {readProject} from "./project-files.js";

export async function sessions(root = liveRoot) {
  let entries;
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  const found = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !uuid.test(entry.name)) continue;
    try {
      const info = JSON.parse(
        await fs.readFile(path.join(root, entry.name, "heartbeat"), "utf8"),
      );
      if (Math.abs(Date.now() - info.time) < 7000)
        found.push({ id: entry.name, host: info.host });
    } catch { }
  }
  return found;
}
export async function request(dir, cmd, args = [], payload) {
  const id = crypto.randomUUID(),
    input = path.join(dir, id + ".req"),
    output = path.join(dir, id + ".res");
  const expires = Date.now() + 12000;
  try {
    await put(input, { cmd, args, payload, expires });
    while (Date.now() < expires + 2000) {
      let text;
      try {
        text = await fs.readFile(output, "utf8");
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
        await delay(70);
        continue;
      }
      if (!text) {
        await delay(70);
        continue;
      }
      const res = JSON.parse(text);
      if (!res.ok) throw Error(res.error);
      return res.result;
    }
    throw Error("No reply. Check live status before retrying.");
  } finally {
    await Promise.all([input, output].map((f) => fs.rm(f, { force: true })));
  }
}
export async function live(argv) {
  const installed = argv[0] === "--installed";
  if (installed) argv.shift();
  const config = process.platform === "win32" ? process.env.APPDATA
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  const root = installed ? path.join(config, "motion-manga", "live") : liveRoot;
  if (!argv.length || argv[0] === "help")
    return console.log(`./manga live [--installed] [--session UUID] COMMAND
sessions | status | list | composition INDEX|parent | select INDEX|camera | mode Masking|Rigging|Animation|Compositing
seek MS | play | pause | undo | redo | fit | canvas NEW.png
open PROJECT.json | ai IMAGE | parts OPTIMIZED [ORIGINAL] | save NEW.json | draft OUT.mp4 | preview OUT.png [MS] | render OUT.mp4 [audio]
source | layer | inspect | trace | propose | accept
add IMAGE... | rig | key | ease | split | bone | suggest | mask | selection | pivot | bind | preset | mesh | audio | sync | check
Project commands use the same arguments as ./manga help, omitting PROJECT.`);
  const active = await sessions(root);
  const target = argv[0] === "--session" ? argv.splice(0, 2)[1] : null;
  const [cmd, ...args] = argv;
  if (cmd === "sessions") return console.log(JSON.stringify(active));
  const match = target
    ? active.filter((s) => target.length >= 6 && s.id.startsWith(target))
    : active;
  if (match.length !== 1)
    throw Error(
      match.length
        ? "Multiple windows. Specify --session UUID"
        : "No connected window. Restart Motion Manga or enable Codex in browser.html.",
    );
  const dir = path.join(root, match[0].id);
  const send = (cmd, args, payload) => request(dir, cmd, args, payload);
  const show = (v) => console.log(JSON.stringify(v, null, 2));
  if (
    [
      "status",
      "composition",
      "list",
      "seek",
      "play",
      "pause",
      "undo",
      "redo",
      "mode",
      "select",
      "fit",
    ].includes(cmd)
  )
    return show(await send(cmd, args));
  if (cmd === "canvas") {
    if (!args[0]) throw Error("Provide a new PNG filename");
    const png = await send("canvas");
    if (!png.startsWith("data:image/png;base64,")) throw Error("Invalid PNG");
    return fs.writeFile(args[0], Buffer.from(png.split(",")[1], "base64"), {
      flag: "wx",
    });
  }
  const operations = [
    "source","layer","inspect","trace","propose","accept",
    "add",
    "rig",
    "bone",
    "pivot", "suggest", "mask", "selection",
    "bind",
    "split",
    "clone",
    "key",
    "ease",
    "preset",
    "mesh",
    "audio",
    "mute",
    "sync",
    "restore",
    "append",
    "settings",
    "check",
    "preview",
    "render",
    "draft",
  ];
  if (!["save", "open", "ai", "parts", ...operations].includes(cmd))
    throw Error("Unknown live command");
  if (cmd === "open") {
    const project = readProject(args[0]);
    return show(await send("open", [], project));
  }
  const { project, time, token } = await send("snapshot",[cmd]);
  if (cmd === "save")
    return fs.writeFile(args[0], JSON.stringify(project), {
      flag: "wx",
      mode: 0o600,
    });
  const tmp = await fs.mkdtemp(path.join(root, "edit-"));
  try {
    const file = path.join(tmp, "scene.json");
    if (!["ai", "parts"].includes(cmd))
      await fs.writeFile(file, JSON.stringify(project), { mode: 0o600 });
    const timeAt={preview:1,bind:2,pivot:3,rig:0};
    if (args.length===timeAt[cmd]) args.push(String(time));
    const child = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, "manga"), cmd, file, ...args],
      { stdio: "inherit" },
    );
    if (child.status !== 0) throw Error("Project command failed");
    if (["preview", "render", "draft", "check", "mask","inspect","source","layer"].includes(cmd)) return;
    const updated = validate(JSON.parse(await fs.readFile(file, "utf8")));
    return show(
      await send("commit", [token, ["ai", "parts"].includes(cmd),cmd,args[0]], updated),
    );
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
