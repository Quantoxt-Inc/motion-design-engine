import test from 'node:test';
import assert from 'node:assert/strict';
import { createGate, lanAddress, pairPage, TRIES, WINDOW } from './lan.mjs';

const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }];
test('the Wi-Fi address, never a bridge, a VPN or a public one', () => {
  assert.equal(lanAddress({ lo: v4('127.0.0.1', true), docker0: v4('172.17.0.1'), 'br-1': v4('172.18.0.1'), wlan0: v4('192.168.1.20') }), '192.168.1.20');
  assert.equal(lanAddress({ lo: v4('127.0.0.1', true), docker0: v4('172.17.0.1'), eth0: v4('8.8.4.4') }), null);
});

test('a device gets in with the code, and only its own cookie counts', () => {
  const g = createGate({ port: 4321 }), other = createGate({ port: 4321 });
  assert.match(g.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(g.check(g.code.toLowerCase().replace('-', ' ')), 'ok');
  const cookie = g.cookie.split(';')[0];
  assert.match(g.cookie, /HttpOnly; SameSite=Lax/);
  assert.equal(g.allows({ headers: { cookie: `a=b; ${cookie}` } }), true);
  assert.equal(g.allows({ headers: {} }), false);
  assert.equal(g.allows({ headers: { cookie: 'studio_4321=' } }), false);
  assert.equal(g.allows({ headers: { cookie: other.cookie.split(';')[0] } }), false, 'a cookie from an earlier run');
});

test('guessing stops after a few wrong codes, then opens again', () => {
  let t = 0;
  const g = createGate({ port: 1, now: () => t });
  for (let i = 0; i < TRIES; i++) assert.equal(g.check('nope'), 'wrong');
  assert.equal(g.check(g.code), 'wait', 'even the right one');
  t = WINDOW + 1;
  assert.equal(g.check(g.code), 'ok');
  assert.match(pairPage('wait'), /Too many wrong codes/);
});
