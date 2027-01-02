// The Library's own default cover: the frame at 1s, which `shots.mjs at 1` just drew. node lib/cover.mjs --dir brands/<name>
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const at = process.argv.indexOf('--dir');
if (at < 0 || !process.argv[at + 1]) { console.error('pass --dir brands/<name>'); process.exit(2); }
const out = join(process.argv[at + 1], 'out');
copyFileSync(join(out, 'at_1.00.png'), join(out, 'poster.png'));
