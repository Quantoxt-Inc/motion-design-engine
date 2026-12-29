# 3D engine

Interactive 3D objects, built in code. One `object.js` gives three outputs: still images, a looping video with a
transparent background, and a live piece for a website. No image generation and no model files.

It has no studio screens yet, so run it by hand.

## Setup

```sh
npm install            # in the factory root: Playwright
cd 3d && npm install   # Three.js and esbuild, kept apart from the root's Three.js
```

`npm warn` about esbuild's install script is fine: it works without it. You also need `ffmpeg`.

## A job

```sh
cp -r 3d/_template 3d/jobs/<name>                       # then build the object in object.js
node 3d/render.mjs  --dir 3d/jobs/<name> --looks        # every look, every view → out/looks.png
node 3d/approve.mjs --dir 3d/jobs/<name> --look <look>  # you pick one (agents never do this)
node 3d/render.mjs  --dir 3d/jobs/<name> --loop         # 8 moments of the loop → out/loop.png
node 3d/preview.mjs --dir 3d/jobs/<name>                # open it live and play with it
node 3d/check.mjs   --dir 3d/jobs/<name>                # the machine checks → out/check.json
node 3d/export.mjs  --dir 3d/jobs/<name>                # → out/delivery/
```

The export refuses to run until a look is approved and the checks passed on the current files.

## What is in `out/delivery/`

| Output | Files |
| --- | --- |
| `images` | Transparent PNGs of every view in every size, and the largest on the background colour |
| `video` | `-loop.webm` (transparent, for sites), `-loop.mov` (transparent, for editors), `-loop.mp4` (on the colour, for chat) |
| `interactive` | `interactive/` to put on a site, and `-preview.mp4`: a short film of someone using it |

Transparent WebM does not play in Safari. Use the interactive piece or a PNG there.

## Put it on a Nuxt site

Copy `interactive/` to `public/<name>/`:

```vue
<script setup>
const box = useTemplateRef('box')
let object
onMounted(async () => {
  const url = '/<name>/object.js'
  const { mount } = await import(/* @vite-ignore */ url)
  object = await mount(box.value)
})
onBeforeUnmount(() => object?.dispose())
</script>

<template><div ref="box" style="height: 480px" /></template>
```

`mount` throws when the browser has no WebGL2. `interactive/index.html` shows how to fall back to `poster.png`.

## Credits

Built-in lettering: outlines from Rubik by the Rubik Project Authors, SIL Open Font License 1.1.
