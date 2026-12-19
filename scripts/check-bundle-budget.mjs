import fs from 'node:fs';
import path from 'node:path';

const NEXT_STATIC = path.resolve(process.cwd(), '.next', 'static');
const MEDIA_DIR = path.join(NEXT_STATIC, 'media');
const CHUNKS_DIR = path.join(NEXT_STATIC, 'chunks');

// Measured on main (2026-12-09): 12 woff2 files (133,288 B), 42 JS chunks (1,228,860 B). Budgets keep ~5% headroom.
// JS re-measured 2026-12-10: 50 chunks (1,290,547 B) with the guest hero ticket back; budget keeps ~3% headroom.
const MAX_FONT_FILES = 13;
const MAX_FONT_BYTES = 144 * 1024;
// JS re-measured 2026-12-19: 50 chunks (1,337,034 B) after ticket wallet QR, ticket status, and companions; budget keeps ~2.6% headroom.
const MAX_JS_BYTES = 1340 * 1024;

function sumFiles(dir, ext) {
  if (!fs.existsSync(dir)) {
    throw new Error(`Missing build directory: ${dir}. Run "npm run build" first.`);
  }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(ext));
  const bytes = files.reduce((acc, f) => acc + fs.statSync(path.join(dir, f)).size, 0);
  return { count: files.length, bytes };
}

const fonts = sumFiles(MEDIA_DIR, '.woff2');
const js = sumFiles(CHUNKS_DIR, '.js');

console.log(`Fonts (.woff2): ${fonts.count} files, ${fonts.bytes} bytes (budget: <= ${MAX_FONT_FILES} files, <= ${MAX_FONT_BYTES} bytes)`);
console.log(`JS chunks (.js): ${js.count} files, ${js.bytes} bytes (budget: <= ${MAX_JS_BYTES} bytes)`);

const failures = [];
if (fonts.count > MAX_FONT_FILES) {
  failures.push(`Font file count ${fonts.count} exceeds budget ${MAX_FONT_FILES}`);
}
if (fonts.bytes > MAX_FONT_BYTES) {
  failures.push(`Font bytes ${fonts.bytes} exceeds budget ${MAX_FONT_BYTES}`);
}
if (js.bytes > MAX_JS_BYTES) {
  failures.push(`JS chunk bytes ${js.bytes} exceeds budget ${MAX_JS_BYTES}`);
}

if (failures.length > 0) {
  console.error('Bundle budget check failed:\n' + failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}

console.log('Bundle budget check passed.');
