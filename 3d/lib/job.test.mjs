import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { blockers, fingerprint, readJob, writeChecks } from './job.mjs'
import { checkLive, checkLoop, checkObject } from './checks.mjs'

const looks = [{ name: 'chrome', material: 'chrome' }]
const kinds = (list) => list.map((f) => f.kind).sort()

test('job.json: defaults fill in, broken ones are refused', () => {
  const job = readJob({ looks })
  assert.deepEqual(job.outputs, ['images'])
  assert.equal(job.views.length, 1)
  assert.equal(readJob({ looks, loop: { seconds: 2 } }).loop.fps, 30)
  assert.throws(() => readJob({}), /looks/)
  assert.throws(() => readJob({ looks, outputs: ['gif'] }), /outputs/)
  assert.throws(() => readJob({ looks, look: 'clay' }), /clay/)
  assert.throws(() => readJob({ looks: [{ name: '../x' }] }), /usable name/)
  assert.throws(() => readJob({ looks, loop: { w: 1081 } }), /even/)
  assert.throws(() => readJob({ looks, loop: { seconds: 1.01 } }), /whole number/)
})

test('export stays shut until a look is approved and the checks match the files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'job3d-'))
  try {
    writeFileSync(join(dir, 'object.js'), 'a')
    const job = { look: 'chrome' }
    assert.equal(blockers(dir, job).length, 2)
    mkdirSync(join(dir, 'docs'))
    writeFileSync(join(dir, 'docs', 'approvals.json'), '{"look":{"name":"clay"}}')
    writeChecks(dir, { ok: true, failures: [] })
    assert.match(blockers(dir, job)[0], /approved look is "clay"/)
    writeFileSync(join(dir, 'docs', 'approvals.json'), '{"look":{"name":"chrome"}}')
    assert.deepEqual(blockers(dir, job), [])
    const before = fingerprint(dir)
    writeFileSync(join(dir, 'docs', 'notes.md'), 'x')
    assert.equal(fingerprint(dir), before, 'notes do not make the checks old')
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'assets', 'logo.svg'), 'x')
    assert.match(blockers(dir, job)[0], /old/)
    writeChecks(dir, { ok: false, failures: [{}] })
    assert.match(blockers(dir, job)[0], /failed/)
  } finally { rmSync(dir, { recursive: true }) }
})

test('checks: a good object passes, each fault is named', () => {
  const good = { frames: [{ where: 'front', coverage: 0.3, edge: 0 }], triangles: 1000, calls: 3, repeat: true, errors: [] }
  assert.deepEqual(checkObject(good), [])
  assert.deepEqual(kinds(checkObject({ frames: [{ where: 'front', coverage: 0.01, edge: 4 }], triangles: 1e6, calls: 99, repeat: false, errors: ['x'] })),
    ['cut-off', 'draw-calls', 'empty', 'not-exact', 'page-error', 'triangles'])
  assert.deepEqual(checkObject({ ...good, triangles: 400_000 }, { triangles: 500_000 }), [], 'a job can raise its budget')
  assert.deepEqual(kinds(checkLoop({ seam: 0.2, moves: 0 })), ['no-motion', 'seam'])
  const live = { interactive: true, reacts: true, calm: true, kilobytes: 200, frames: [{ where: 'phone', edge: 0 }], errors: [] }
  assert.deepEqual(checkLive(live), [])
  assert.deepEqual(kinds(checkLive({ ...live, reacts: false, calm: false, kilobytes: 5000, frames: [{ where: 'phone', edge: 9 }] })),
    ['cut-off', 'no-reaction', 'reduced-motion', 'too-heavy'])
  assert.deepEqual(kinds(checkLive({ ...live, interactive: false })), ['not-interactive'])
})
