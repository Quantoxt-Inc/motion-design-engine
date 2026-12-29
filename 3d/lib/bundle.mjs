// Packs a job into one JavaScript module that runs on any site, with no build step and no Three.js to install.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { ENGINE } from './job.mjs'

export async function bundle({ dir, job, content }) {
  // Only what the browser needs: the brief, budgets and unused looks stay home.
  const { look, looks, views, loop, shadow, shadowColor, name } = job
  const lean = { name, look, looks: looks.filter((l) => l.name === look), views: views.slice(0, 1), loop: { seconds: loop.seconds }, shadow, shadowColor }
  const result = await build({
    stdin: {
      resolveDir: ENGINE,
      contents: `
        import build from ${JSON.stringify(`${dir}/object.js`)}
        import { mountStage } from './lib/stage.js'
        const options = { job: ${JSON.stringify(lean)}, content: ${JSON.stringify(content)}, base: new URL('.', import.meta.url).href }
        /** Puts the object inside \`element\`, which needs a size. Returns { dispose }. Throws when there is no WebGL2. */
        export async function mount(element) {
          const { dispose } = await mountStage(element, build, options)
          return { dispose }
        }`,
    },
    // A job can live anywhere on disk; Three.js always comes from the engine.
    nodePaths: [`${ENGINE}/node_modules`],
    bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, logLevel: 'silent', legalComments: 'eof',
  })
  const code = Buffer.from(result.outputFiles[0].contents)
  return { code, kilobytes: gzipSync(code).length / 1024 }
}
