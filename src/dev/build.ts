import { readdir, readFile, rm } from "node:fs/promises";
import { build } from "esbuild";

const outdir = "extensions/tars/scripts";
const pkg = JSON.parse(await readFile("package.json", "utf8")) as { version: string };

const entries = (await readdir("src/bin"))
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
  .map((f) => `src/bin/${f}`);

for (const f of await readdir(outdir).catch(() => [])) {
  if (f.endsWith(".mjs")) await rm(`${outdir}/${f}`);
}

try {
  await build({
    entryPoints: entries,
    outdir,
    outExtension: { ".js": ".mjs" },
    bundle: true,
    platform: "node",
    target: "node24",
    format: "esm",
    // Bundled CommonJS dependencies call require() for Node built-ins; ESM has none.
    banner: {
      js: 'import { createRequire as __tarsCreateRequire } from "node:module";\nconst require = __tarsCreateRequire(import.meta.url);',
    },
    define: { TARS_VERSION: JSON.stringify(pkg.version) },
    logLevel: "warning",
  });
} catch {
  process.exit(1);
}
