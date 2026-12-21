// Offline fallback for this project's named ESM imports when esbuild is absent.
import fs from "node:fs";
import path from "node:path";
const modules = new Map();
function bundle(file) {
  if (modules.has(file)) return modules.get(file).id;
  const mod = { id: "module" + modules.size };
  modules.set(file, mod);
  const names = [];
  const source = fs.readFileSync(file, "utf8")
    .replace(/^import (\{[^}]+\}|\* as \w+) from ["']([^"']+)["'];/gm, (_, bindings, src) => {
      const ref = bundle(path.join(path.dirname(file), src));
      return "const " + bindings.replace("* as ", "") + "=" + ref + ";";
    }).replace(/^export ((?:async )?(?:function|const|let|class) (\w+))/gm, (_, decl, name) => {
      names.push(name); return decl;
    });
  mod.code = "const " + mod.id + "=(()=>{\n" + source + "\nreturn {" + names.join(",") + "};})();";
  modules.delete(file);
  modules.set(file, mod);
  return mod.id;
}
bundle("src/ui.js");
fs.writeFileSync("web-bundle.js", '(()=>{"use strict";\n' + Array.from(modules.values(), m => m.code).join("\n") + '\n})();');
