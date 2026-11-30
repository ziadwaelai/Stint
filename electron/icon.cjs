// Draws the tray icon (a violet-to-pink gradient dot) as a PNG, so no image file is needed.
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

function makeIconPng(size = 32) {
  const from = [139, 92, 246];
  const to = [236, 72, 153];
  const row = size * 4 + 1;
  const raw = Buffer.alloc(row * size);
  const r = size / 2 - 1;
  for (let y = 0; y < size; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2;
      const dy = y + 0.5 - size / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const alpha = Math.max(0, Math.min(1, r - dist + 0.5));
      const t = (x + y) / (2 * size);
      const i = y * row + 1 + x * 4;
      raw[i] = Math.round(from[0] + (to[0] - from[0]) * t);
      raw[i + 1] = Math.round(from[1] + (to[1] - from[1]) * t);
      raw[i + 2] = Math.round(from[2] + (to[2] - from[2]) * t);
      // small white center dot
      const inner = Math.max(0, Math.min(1, size * 0.16 - dist + 0.5));
      if (inner > 0) {
        raw[i] = Math.round(raw[i] + (255 - raw[i]) * inner);
        raw[i + 1] = Math.round(raw[i + 1] + (255 - raw[i + 1]) * inner);
        raw[i + 2] = Math.round(raw[i + 2] + (255 - raw[i + 2]) * inner);
      }
      raw[i + 3] = Math.round(alpha * 255);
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
