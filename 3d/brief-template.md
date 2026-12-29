# Brief: ____ (job name)

> Saved to `3d/briefs/<job>.md` by the studio's 3D section. Start the job there, or tell the agent: `follow 3d/jobs/<job>/docs/brief.md`

Read `3d/AGENTS.md` first: it is the rulebook for 3D jobs.

---

## 1. The object

**Describe what you want:** ____

**The client's own words (paste their message as they sent it):** ____

---

## 2. What you need

**Outputs** *(any)*
- [ ] Images: transparent PNGs, every angle, three sizes
- [ ] Video: a loop, transparent and on the background colour
- [ ] Interactive: a live piece for a website

**What should it do when someone plays with it** *(any)*
- [ ] Lean towards the pointer
- [ ] Turn when dragged
- [ ] Do something on a tap or click: ____
- [ ] Agent decides

**Where it will be used:** ____

---

## 3. The brand

**Logo file on this computer (SVG is best):** ____

**Brand colour (hex):** ____

**Background colour (hex):** ____

---

## 4. More options

*Leave any of this blank and the agent decides.*

**Finish** *(pick up to 3: each one becomes a look you choose from)*
- [ ] Chrome
- [ ] Gold
- [ ] Satin metal
- [ ] Clay
- [ ] Soft plastic
- [ ] Glass
- [ ] Agent decides

**Shape of the picture**
- [ ] Square · 1080×1080
- [ ] Portrait · 1080×1350
- [ ] Story · 1080×1920
- [ ] Wide · 1920×1080

**Length of the loop**
- [ ] 4s
- [ ] 6s
- [ ] 8s

**Avoid:** ____

---

### Notes for the agent
- Read `3d/AGENTS.md` before anything else, then this brief, then every file in `assets/refs/` with its note in `refs.md`.
- Work from the client's own words when they are there. List what is unclear as questions, and ask before you build.
- Build only the ticked outputs. `job.json` already has them, with the finishes, the shape and the loop length.
- Copy the logo into `assets/` and build it with `kit.fromSvg`. Never redraw it by eye.
- Offer three looks that really differ, render them, then stop. The human picks one in the studio.
- `____`, nothing ticked, or **Agent decides** all mean: decide, and say what you picked and why.
