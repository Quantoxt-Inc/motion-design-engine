// The human picks a look. Agents never run this for them.
//   node 3d/approve.mjs --dir 3d/jobs/<name> --look <look>
// Sets job.json "look" and records the choice in docs/approvals.json, which export.mjs reads.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { args, fail, loadJob } from './lib/job.mjs'

const { opt } = args()
let loaded
try { loaded = loadJob(opt('dir')) } catch (e) { fail(e.message) }
const { dir, job } = loaded
const look = opt('look')
if (!job.looks.some((l) => l.name === look)) fail(`pass --look with one of: ${job.looks.map((l) => l.name).join(', ')}`)
if (!job.views.every((v) => existsSync(join(dir, 'out', 'looks', `${look}-${v.name}.png`)))) fail('Its stills are not rendered yet. Run render.mjs --looks and look at them first.')

const jobFile = join(dir, 'job.json')
writeFileSync(jobFile, `${JSON.stringify({ ...JSON.parse(readFileSync(jobFile, 'utf8')), look }, null, 2)}\n`)
const file = join(dir, 'docs', 'approvals.json')
let all = {}
if (existsSync(file)) all = JSON.parse(readFileSync(file, 'utf8'))
mkdirSync(join(dir, 'docs'), { recursive: true })
writeFileSync(file, `${JSON.stringify({ ...all, look: { name: look, at: new Date().toISOString() } }, null, 2)}\n`)
console.log(`look approved: ${look}`)
