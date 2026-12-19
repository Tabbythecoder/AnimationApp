async function browserStore() {
  const base = await window.showDirectoryPicker({
    mode: "readwrite",
    id: "motion-manga-live",
  });
  if (base.name !== "live") throw Error("Choose ~/animationapp/work/live");
  const id = crypto.randomUUID();
  const dir = await base.getDirectoryHandle(id, { create: true });
  return {
    id,
    async next() {
      for await (const [name, handle] of dir.entries()) {
        if (handle.kind !== "file" || !/^[a-f0-9-]{36}\.req$/.test(name))
          continue;
        const raw = await (await handle.getFile()).text();
        await dir.removeEntry(name);
        return { id: name.slice(0, -4), raw };
      }
      return null;
    },
    async write(name, data) {
      const f = await dir.getFileHandle(name, { create: true });
      const stream = await f.createWritable();
      await stream.write(JSON.stringify(data));
      await stream.close();
    },
    async close() {
      await base.removeEntry(id, { recursive: true });
    },
  };
}
export function connectControl(button, handler) {
  let running = null,
    busy = false;
  const desktop = window.desktop;
  async function toggle() {
    if (busy) return;
    busy = true;
    try {
      if (running) {
        const prev = running;
        running = null;
        await prev.close();
        return;
      }
      const store = desktop
        ? {
            id: await desktop.action("live-start"),
            next: () => desktop.action("live-next"),
            write: (name, data) => desktop.action("live-write", { name, data }),
            close: () => desktop.action("live-close"),
          }
        : await browserStore();
      running = store;
      button.textContent = "Codex · " + store.id.slice(0, 6);
      button.title = "Disconnect Codex";
      button.className = "active";
      let last = 0;
      async function poll() {
        if (store !== running) return;
        try {
          if (Date.now() - last >= 1500) {
            last = Date.now();
            await store.write("heartbeat", {
              host: desktop ? "electron" : "browser",
              time: last,
            });
          }
          const msg = await store.next();
          if (store !== running) return;
          if (msg) {
            let reply;
            try {
              const { cmd, args, payload, expires } = JSON.parse(msg.raw);
              if (!Number.isFinite(expires) || Date.now() > expires)
                throw Error("Command expired");
              reply = { ok: true, result: await handler(cmd, args, payload) };
            } catch (err) {
              reply = { ok: false, error: err.message };
            }
            if (store === running) await store.write(msg.id + ".res", reply);
          }
          setTimeout(poll, 180);
        } catch (err) {
          if (running === store) {
            running = null;
            button.textContent = "Connect Codex";
            button.className = "";
            button.title = err.message;
            await store.close().catch(() => {});
          }
        }
      }
      poll();
    } finally {
      busy = false;
      if (!running) {
        button.textContent = "Connect Codex";
        button.title = "Connect Codex";
        button.className = "";
      }
    }
  }
  button.onclick = () =>
    toggle().catch((err) => {
      if (err.name !== "AbortError") alert(err.message);
    });
  if (desktop) toggle().catch((err) => (button.title = err.message));
}
