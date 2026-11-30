// Draws the app/tray icon (a graphite stopwatch face with a red marker) as a PNG, so no image file is needed.
const zlib = require('zlib');

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const GRAPHITE = [28, 33, 43];
const WHITE = [255, 255, 255];
const SIGNAL = [238, 61, 36];
const cover = (v) => Math.max(0, Math.min(1, v + 0.5));

// The Stint mark: a graphite disc with a timer ring. Two thirds of the ring is a red progress arc
// (a stint in progress) with a round cap; the rest is a faint track. A white dot marks the center.
function makeIconPng(size = 32) {
  const row = size * 4 + 1;
  const raw = Buffer.alloc(row * size);
  const c = size / 2;
  const R = size / 2 - 0.5;
  const ringR = R * 0.58;
  const ringW = Math.max(R * 0.16, 1.2);
  const arcEnd = (2 / 3) * 2 * Math.PI; // clockwise from 12 o'clock
  const capX = c + ringR * Math.sin(arcEnd);
  const capY = c - ringR * Math.cos(arcEnd);
  const centerR = R * 0.12;
  const TRACK = [74, 81, 94];

  for (let y = 0; y < size; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px - c;
      const dy = py - c;
      const d = Math.hypot(dx, dy);
      const disc = cover(R - d);
      const ring = cover(ringW / 2 - Math.abs(d - ringR));
      let a = Math.atan2(dx, -dy); // 0 at 12 o'clock, clockwise
      if (a < 0) a += 2 * Math.PI;
      const onArc = a <= arcEnd ? 1 : 0;
      const startCap = cover(ringW / 2 - Math.hypot(px - c, py - (c - ringR)));
      const endCap = cover(ringW / 2 - Math.hypot(px - capX, py - capY));
      const red = Math.max(ring * onArc, startCap, endCap);
      const center = cover(centerR - d);
      let col = GRAPHITE;
      col = col.map((v, i) => v + (TRACK[i] - v) * ring);
      col = col.map((v, i) => v + (SIGNAL[i] - v) * red);
      col = col.map((v, i) => v + (WHITE[i] - v) * center);
      const i = y * row + 1 + x * 4;
      raw[i] = Math.round(col[0]);
      raw[i + 1] = Math.round(col[1]);
      raw[i + 2] = Math.round(col[2]);
      raw[i + 3] = Math.round(disc * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = { makeIconPng };

// `node electron/icon.cjs out.png 256` writes an icon file (used for the installer icon).
if (require.main === module) {
  const [out = 'build/icon.png', size = '256'] = process.argv.slice(2);
  require('fs').mkdirSync(require('path').dirname(out), { recursive: true });
  require('fs').writeFileSync(out, makeIconPng(Number(size)));
  console.log(`wrote ${out}`);
}
