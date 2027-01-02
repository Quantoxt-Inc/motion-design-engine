// Skia has no unicode-range, so a font file limited to a few characters would draw all the others too. This gives back
// the file with only those characters in its character map (cmap). TrueType and OpenType files only: null for the rest.
export function parseRange(css) {
  return css.split(',').map((part) => {
    const m = part.trim().match(/^U\+([0-9a-f]{1,6})(\?*)(?:-([0-9a-f]{1,6}))?$/i);
    if (!m) throw new Error(`can't read the unicode-range ${part.trim()}`);
    return [parseInt(m[1] + m[2].replace(/\?/g, '0'), 16), parseInt(m[3] ?? m[1] + m[2].replace(/\?/g, 'F'), 16)];
  });
}

// Every [character, glyph] in a cmap subtable of format 4 or 12, the two that matter.
function* pairs(cmap, at) {
  const format = cmap.readUInt16BE(at);
  if (format === 12) {
    for (let i = 0, o = at + 16; i < cmap.readUInt32BE(at + 12); i++, o += 12) {
      const first = cmap.readUInt32BE(o), last = cmap.readUInt32BE(o + 4), glyph = cmap.readUInt32BE(o + 8);
      for (let c = first; c <= last; c++) yield [c, glyph + c - first];
    }
  } else if (format === 4) {
    const n = cmap.readUInt16BE(at + 6), ends = at + 14, starts = ends + n + 2, deltas = starts + n, offsets = deltas + n;
    for (let i = 0; i < n; i += 2) {
      const first = cmap.readUInt16BE(starts + i), last = cmap.readUInt16BE(ends + i), delta = cmap.readUInt16BE(deltas + i), offset = cmap.readUInt16BE(offsets + i);
      for (let c = first; c <= last && c < 0xffff; c++) {
        let glyph = c;
        if (offset) { glyph = cmap.readUInt16BE(offsets + i + offset + 2 * (c - first)); if (!glyph) continue; }
        glyph = (glyph + delta) & 0xffff;
        if (glyph) yield [c, glyph];
      }
    }
  }
}

export function limitFont(file, css) {
  if (![0x00010000, 0x4f54544f].includes(file.readUInt32BE(0))) return null;
  const keep = parseRange(css), tables = file.readUInt16BE(4);
  let entry = 12;
  while (entry < 12 + 16 * tables && file.toString('latin1', entry, entry + 4) !== 'cmap') entry += 16;
  if (entry >= 12 + 16 * tables) return null;
  const cmap = file.subarray(file.readUInt32BE(entry + 8), file.readUInt32BE(entry + 8) + file.readUInt32BE(entry + 12));
  const map = new Map();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const o = 4 + 8 * i, platform = cmap.readUInt16BE(o);
    if (platform !== 0 && platform !== 3) continue;
    for (const [c, glyph] of pairs(cmap, cmap.readUInt32BE(o + 4))) if (keep.some(([a, b]) => c >= a && c <= b)) map.set(c, glyph);
  }
  // A new map, one group per character, added at the end of the file with the table entry pointing to it.
  const chars = [...map].sort((a, b) => a[0] - b[0]), table = Buffer.alloc(12 + 16 + 12 * chars.length);
  table.writeUInt16BE(1, 2); table.writeUInt16BE(3, 4); table.writeUInt16BE(10, 6); table.writeUInt32BE(12, 8);
  table.writeUInt16BE(12, 12); table.writeUInt32BE(table.length - 12, 16); table.writeUInt32BE(chars.length, 24);
  chars.forEach(([c, glyph], i) => { table.writeUInt32BE(c, 28 + 12 * i); table.writeUInt32BE(c, 32 + 12 * i); table.writeUInt32BE(glyph, 36 + 12 * i); });
  const start = Math.ceil(file.length / 4) * 4, out = Buffer.alloc(start + table.length);
  file.copy(out); table.copy(out, start);
  let sum = 0;
  for (let i = 0; i < table.length; i += 4) sum = (sum + table.readUInt32BE(i)) >>> 0;
  out.writeUInt32BE(sum, entry + 4); out.writeUInt32BE(start, entry + 8); out.writeUInt32BE(table.length, entry + 12);
  return out;
}
