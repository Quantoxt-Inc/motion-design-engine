// The studio on your Wi-Fi (`node studio.mjs --lan`), for a phone. The studio can run commands on this computer, so
// nothing is served there until the device has typed the code printed in the terminal. The code and the cookie a device
// gets for it last until the studio stops. The address on this computer (127.0.0.1) needs no code.
// Plain http: fine on your own Wi-Fi, not on a network you share with strangers.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // none that look alike
export const TRIES = 10, WINDOW = 10 * 60 * 1000;

/** This computer's Wi-Fi or cable address: private, and not a Docker or VPN bridge. */
export function lanAddress(nets = networkInterfaces()) {
  const all = Object.entries(nets).flatMap(([name, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, ip: a.address })));
  const ok = all.filter((a) => !/^(docker|br-|veth|virbr|tun|tap|wg|tailscale|zt)/.test(a.name) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.ip));
  return (ok.find((a) => /^(wl|en|eth)/.test(a.name)) ?? ok[0])?.ip ?? null;
}

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export function createGate({ port, now = Date.now } = {}) {
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), token = randomBytes(32).toString('hex');
  const name = `studio_${port}`;
  let wrong = [];
  return {
    code: `${code.slice(0, 4)}-${code.slice(4)}`,
    /** Has this device typed the code? */
    allows: (req) => (req.headers.cookie ?? '').split(/; */).some((c) => c.startsWith(`${name}=`) && same(c.slice(name.length + 1), token)),
    /** 'ok', 'wrong', or 'wait' after too many wrong ones. */
    check(typed) {
      wrong = wrong.filter((t) => now() - t < WINDOW);
      if (wrong.length >= TRIES) return 'wait';
      if (same(String(typed ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), code)) return 'ok';
      wrong.push(now());
      return 'wrong';
    },
    cookie: `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`,
  };
}

const SAY = { wrong: 'That code is not right. Check it and try again.', wait: 'Too many wrong codes. Wait 10 minutes, or restart the studio for a new code.' };
export const pairPage = (state) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Motion studio</title><style>
:root { color-scheme: light dark; --bg: #ECECEC; --ink: #171717; --soft: #5A5A5A; --field: #FFF; --line: #A3A3A3; --on: #F5F5F5; --bad: #A8321F }
@media (prefers-color-scheme: dark) { :root { --bg: #232323; --ink: #F0F0F0; --soft: #A8A8A8; --field: #1B1B1B; --line: #555; --on: #191919; --bad: #FF8A7A } }
body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, sans-serif }
form { width: min(100%, 320px); display: grid; gap: 12px } h1 { font-size: 1.5rem; margin: 0 } p { margin: 0; color: var(--soft) } .bad { color: var(--bad) }
input, button { font: inherit; min-height: 48px; border-radius: 6px; box-sizing: border-box; width: 100% }
input { background: var(--field); color: var(--ink); border: 1px solid var(--line); text-align: center; font: 600 1.25rem ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase }
button { background: var(--ink); color: var(--on); border: 0; font-weight: 600 }
</style></head><body><form method="post" action="/pair"><h1>Motion studio</h1><p><label for="code">Type the code shown where the studio was started.</label></p>
<input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" required autofocus>${SAY[state] ? `<p class="bad" role="alert">${SAY[state]}</p>` : ''}
<button>Open the studio</button></form></body></html>`;
