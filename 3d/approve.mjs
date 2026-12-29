// The human picks a look, here or in the studio. Agents never run this for them.
//   node 3d/approve.mjs --dir 3d/jobs/<name> --look <look>
// Sets job.json "look" and records the choice in docs/approvals.json, which export.mjs reads.
import { approveLook, args, fail, loadJob } from './lib/job.mjs'

const { opt } = args()
let loaded
try { loaded = loadJob(opt('dir')) } catch (e) { fail(e.message) }
const why = approveLook(loaded.dir, opt('look'))
if (why) fail(`${why} Pass --look, after render.mjs --looks.`)
console.log(`look approved: ${opt('look')}`)
