import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const roots = ["js", "scripts"];
const files = [];

function collect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(file);
    else if (/\.(?:js|mjs)$/.test(entry.name)) files.push(file);
  }
}

for (const root of roots) collect(root);

const failures = [];
for (const file of files.sort()) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) failures.push(`${file}\n${result.stderr || result.stdout}`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`Syntax-checked ${files.length} JavaScript modules.`);
