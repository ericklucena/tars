import { createRequire as __tarsCreateRequire } from "node:module";
const require = __tarsCreateRequire(import.meta.url);

// src/core/version.ts
function formatVersion(info) {
  return `${JSON.stringify({ name: info.name, version: info.version })}
`;
}

// src/bin/version.ts
process.stdout.write(formatVersion({ name: "tars", version: "0.1.3" }));
