import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", env:{...process.env,XDG_CONFIG_HOME:tmp,APPDATA:tmp} });
    child.on("error", reject);
    child.on("close", code => code ? reject(Error("Exit " + code)) : resolve());
  });
}
import { setTimeout as delay } from "node:timers/promises";
import { localStore } from "../src/live-store.js";
import { request, sessions } from "../src/live-client.js";
import { runEditor } from "./ui.mjs";

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "motion-live-"));
const root = path.join(tmp, "work/live");
const store = await localStore(root);
try {
  for (const name of ["manga", "package.json"])
    await fs.copyFile(name, path.join(tmp, name));
  await fs.cp("src", path.join(tmp, "src"), { recursive: true });
  await fs.symlink(path.resolve("upstream"), path.join(tmp, "upstream"));
  const { click } = runEditor({
    action: async (cmd, data) => {
      switch (cmd) {
        case "live-start":
          return store.id;
        case "live-next":
          return store.next();
        case "live-write":
          return store.write(data.name, data.data);
        case "live-close":
          return store.close();
        default:
          throw Error(cmd);
      }
    },
  });
  const dir = path.join(root, store.id);
  const call = async (...args) => {
    const out = path.join(tmp, "result");
    await run("bash", [
      "-c",
      'out=$1;shift;exec "$@" >"$out"',
      "test",
      out,
      process.execPath,
      path.join(tmp, "manga"),
      "live",
      ...args,
    ]);
    return fs.readFile(out, "utf8");
  };
  const json = async (...args) => JSON.parse(await call(...args));
  const installed=await localStore(path.join(tmp,"motion-manga","live"));
  try {
    await installed.write("heartbeat",{time:Date.now(),host:"desktop"});
    assert.deepEqual(await json("--installed","sessions"),[{id:installed.id,host:"desktop"}]);
  } finally { await installed.close(); }
  await run("ffmpeg", [
    "-v", "error", "-f", "lavfi", "-i", "color=white:s=320x180", "-frames:v", "1",
    path.join(tmp, "Background.png"),
  ]);
  await delay(100);
  assert.equal((await json("status")).layers, 0);
  await call("add", path.join(tmp, "Background.png"));
  assert.equal((await json("list"))[0].name, "Background");
  const source=(await json("list"))[0];
  const actor=await json("character-create",source.id,"Alice");
  assert.equal((await json("character-list"))[0].id,actor.id);
  assert.equal((await json("character-inspect",actor.id)).sourceId,source.id);
  await call("source","@"+source.id,path.join(tmp,"actor.png"));
  assert.ok((await fs.stat(path.join(tmp,"actor.png"))).size>0);
  await call("undo");
  await call("mode","Animation");
  await call("key", "0", "0", "x", "2");
  assert.equal((await json("list"))[0].tracks.x[0].value, 2);
  assert.equal((await json("seek", "100")).time, 100);
  await call("undo");
  assert.equal((await json("list"))[0].tracks.x, undefined);
  await call("redo");
  await call("suggest", "0", "86", "90");
  assert.deepEqual((await json("list"))[0].proposal, [86, 90]);
  await call("pivot", "0", "85", "91");
  assert.equal((await json("list"))[0].px, 85);
  const analysis=await json("inspect","0","spans");
  assert.equal(analysis.opaque,320*180);
  assert.deepEqual(analysis.spans[0],[0,0,320]);
  await call("trace","0","5","5","10");
  assert.equal((await json("status")).mode,"Masking");
  assert.deepEqual((await json("inspect","0")).points,[[0,0],[320,0],[320,180],[0,180]]);
  assert.equal((await json("list"))[0].selection,true);
  await call("propose","0","[[20,20,3,-4],[100,10],[85,80],[20,70]]");
  const draft=await json("inspect","0");
  assert.deepEqual(draft.points[0],[20,20,3,-4]);
  await call("accept","0","Panel");
  assert.equal((await json("list")).length,2);
  for(const cmd of ["layer","source","mask"])await call(cmd,"0",path.join(tmp,cmd+".png"));
  assert.ok((await json("inspect","0")).transparent>0);
  await call("undo");await call("undo");await call("undo");
  assert.equal((await json("list"))[0].selection,false);
  await call("selection", "0", path.join(tmp, "Background.png"));
  assert.equal((await json("list"))[0].selection, true);
  await call("mask", "0", path.join(tmp, "selection.png"));
  await call("preview", path.join(tmp, "frame.png"));
  assert.ok((await fs.stat(path.join(tmp, "frame.png"))).size > 0);
  await call("save", path.join(tmp, "saved.json"));
  await call("open", path.join(tmp, "saved.json"));
  const snap = await request(dir, "snapshot");
  await click("modes", "Rigging");
  await click("right", "Add bone");
  await assert.rejects(
    request(dir, "commit", [snap.token], snap.project),
    /Scene changed/,
  );
  assert.equal((await json("status")).layers, 2);
  await assert.rejects(request(dir, "seek", ["-1"]), /Invalid playhead/);
  await assert.rejects(request(dir, "eval"), /Unsupported/);
  await click("menus", "Codex · " + store.id.slice(0, 6));
  assert.deepEqual(await sessions(root), []);
  console.log("Live CLI / editor round trip passed");
} finally {
  await store.close();
  await fs.rm(tmp, { recursive: true, force: true });
}
