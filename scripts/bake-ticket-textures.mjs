/**
 * Bakes the ink-independent procedural noise of the 3D tickets into PNGs.
 *
 * ticket-hierro.html / ticket-papel.html used to evaluate hash/fbm/worley for
 * every pixel (PX x PY) on the main thread at load time (~14 s of CPU). None of
 * those fields depends on the printed text, so they are computed here once and
 * the pages only read them back. The math below is copied verbatim from the
 * pages; if you change a field formula, change it in both places and rerun:
 *
 *   node scripts/bake-ticket-textures.mjs
 *
 * Output: public/tickets/textures/{iron,paper}-{a,b}.png at half size (8-bit RGB, no color
 * profile, so canvas getImageData returns the raw values).
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const W = 0.062, H = 0.152, hh = H / 2
const PX = 900, PY = Math.round((PX * H) / W)
/** The baked fields are low-frequency, so they are stored at half size and the page upscales them (smoothed). */
const BX = PX / 2, BY = PY / 2
const PERF_Y = -H / 2 + 0.04

function hash(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}
function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5 }
  return s
}
function worley(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y)
  let best = 9
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j
    const px = cx + hash(cx, cy), py = cy + hash(cx + 31, cy - 17)
    const d = Math.hypot(x - px, y - py)
    if (d < best) best = d
  }
  return Math.min(best, 1)
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const sstep = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t) }

/** soil can reach 1.5, so it is stored divided by SOIL_MAX (the page multiplies it back). */
const SOIL_MAX = 1.5

const A = { iron: new Uint8Array(BX * BY * 3), paper: new Uint8Array(BX * BY * 3) }
const B = { iron: new Uint8Array(BX * BY * 3) }
const q = (v) => Math.round(clamp01(v) * 255)

for (let bj = 0; bj < BY; bj++) {
  for (let bi = 0; bi < BX; bi++) {
    const o = (bj * BX + bi) * 3
    const i = bi * 2 + 0.5, j = bj * 2 + 0.5
    const nx = i / PX, ny = j / PY
    const u = nx * 7, v = ny * 17
    const edge = clamp01(Math.min(nx, 1 - nx) * 9) * clamp01(Math.min(ny, 1 - ny) * 26)

    // paper: A = crease, soil/SOIL_MAX (fiber and pore are cheap and stay in the page)
    const soil = sstep(0.42, 0.88, fbm(u * 3 + 21, v * 3, 4)) * (1 - edge * 0.42)
               + sstep(0.62, 0.98, fbm(u * 9 + 5, v * 9 + 3, 3)) * 0.5
    A.paper[o] = q(fbm(u * 1.7, v * 2.6, 3))
    A.paper[o + 1] = q(soil / SOIL_MAX)

    // iron: A = grain, ox, detail · B = drip (micro and brush are cheap and stay in the page)
    const wx1 = nx * 9 + fbm(u * 2.2, v * 2.2, 3) * 5.5
    const wy1 = ny * 21 + fbm(u * 2.2 + 17, v * 2.2 + 9, 3) * 6.5
    const c1 = 1 - sstep(0.05, 0.62, worley(wx1, wy1))
    const c2 = 1 - sstep(0.02, 0.4, worley(wx1 * 2.7 + 31, wy1 * 2.7 + 13))
    const detail = fbm(u * 15 + 60, v * 15 + 30, 4)
    const drip = sstep(0.62, 0.98, fbm(u * 26 + 90, v * 1.6 + 40, 3)) * sstep(0.08, 0.6, ny)
    const perfBand = Math.exp(-Math.pow((ny - (hh - PERF_Y) / H) / 0.045, 2))
    const field = clamp01(sstep(0.46, 0.86, fbm(u * 1.5 + 5, v * 2.0, 4)) * 1.15 + (1 - edge) * 0.75 + perfBand * 0.35)
    const ox = clamp01((c1 * 0.75 + c2 * 0.45 * detail + drip * 0.35) * field * 1.35 - 0.12)
    A.iron[o] = q(fbm(u * 26, v * 26, 3))
    A.iron[o + 1] = q(ox)
    A.iron[o + 2] = q(detail)
    B.iron[o] = q(drip)
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(BX, 0); ihdr.writeUInt32BE(BY, 4); ihdr[8] = 8; ihdr[9] = 2
  const raw = Buffer.alloc((BX * 3 + 1) * BY)
  for (let j = 0; j < BY; j++) {
    raw[j * (BX * 3 + 1)] = 0
    Buffer.from(rgb.buffer, j * BX * 3, BX * 3).copy(raw, j * (BX * 3 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

const dir = fileURLToPath(new URL('../public/tickets/textures/', import.meta.url))
mkdirSync(dir, { recursive: true })
for (const kind of ['iron', 'paper']) {
  writeFileSync(dir + `${kind}-a.png`, png(A[kind]))
  if (kind === 'iron') writeFileSync(dir + `${kind}-b.png`, png(B[kind]))
}
console.log(`baked ${PX}x${PY} textures into ${dir}`)
