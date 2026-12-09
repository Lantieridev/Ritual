import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const dictDir = path.resolve("src/core/i18n/dictionaries");

function loadTsExport(filePath, exportName) {
  const source = fs.readFileSync(filePath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports });
  return mod.exports[exportName];
}

function collectKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const esAR = loadTsExport(path.join(dictDir, "es-AR.ts"), "esAR");
const en = loadTsExport(path.join(dictDir, "en.ts"), "en");

const esKeys = new Set(collectKeys(esAR));
const enKeys = new Set(collectKeys(en));

const missingInEn = [...esKeys].filter((k) => !enKeys.has(k));
const extraInEn = [...enKeys].filter((k) => !esKeys.has(k));

if (missingInEn.length > 0 || extraInEn.length > 0) {
  if (missingInEn.length > 0) {
    console.error("Missing keys in en.ts:", missingInEn.join(", "));
  }
  if (extraInEn.length > 0) {
    console.error("Extra keys in en.ts:", extraInEn.join(", "));
  }
  process.exit(1);
}

console.log(`i18n check passed: ${esKeys.size} keys match between es-AR and en.`);
