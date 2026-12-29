// Opens a job live, for a human to look at.  node 3d/preview.mjs --dir 3d/jobs/<name>    (add ?look=<look> to see another one)
import { serve } from '../lib/serve.mjs'
import { ROOT, args, fail, loadJob } from './lib/job.mjs'

try {
  const { dir } = loadJob(args().opt('dir'))
  const { url } = await serve(dir, [ROOT])
  console.log(`${url}3d/lib/page.html   (Ctrl+C to stop)`)
} catch (e) { fail(e.message) }
