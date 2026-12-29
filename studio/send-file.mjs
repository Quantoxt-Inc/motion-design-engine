// One file to the browser. Byte ranges, so a player can seek without loading 60 MB first.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

/** download: a file name to save it as. cache: the cache-control header. */
export async function sendFile(req, res, file, { download, cache = 'no-cache' } = {}) {
  const { size } = await stat(file);
  const headers = { 'content-type': TYPES[file.split('.').pop()] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': cache };
  if (download) headers['content-disposition'] = `attachment; filename="${download}"`;
  const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  let start = 0, end = size - 1, code = 200;
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
    code = 206; headers['content-range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['content-length'] = end - start + 1;
  res.writeHead(code, headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}
