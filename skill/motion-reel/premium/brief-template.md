# Brief (premium intake form)

Copy this file to your film folder as `docs/brief.md`, fill it in, then tell your agent
to follow it with the motion-reel skill. Checkboxes: tick what you want (`- [x]`).
Text fields: replace `____` with your answer. Don't know? Tick **Agent decides** —
the agent picks, explains why in the shotlist, and asks you if the choice is material.
Real logos, UI and copy only; never redrawn from imagination.

---

## 1. Source (the main input)

*Give at least one. The agent reads it first and derives story, copy, features, look,
colors, fonts and logos from it.*

**Website URL:** ____

**Local codebase path:** ____

**GitHub repo URL:** ____

**Optional pointers** *(leave `____` and the agent finds them in the source)*
- **Design tokens file (css / json):** ____
- **Logo folder:** ____
- **Font files location:** ____
- **Pages / screens worth showing:** ____
- **Public data / API for live numbers:** ____

---

## 2. Job

**Product name:** ____

**Film folder:** `./motion/____` (lowercase, no spaces)

**Pattern**
- [ ] A · Product reel: hook → product → features → proof → logo + CTA
- [ ] B · Educational explainer: a story that teaches one idea
- [ ] Agent decides

**Duration**
- [ ] 15s
- [ ] 20s
- [ ] 30s
- [ ] 45s
- [ ] 60s
- [ ] Other: ____
- [ ] Agent decides

**Formats** *(any; the first ticked is primary)*
- [ ] 9:16 · 1080×1920 (Reels / TikTok / Shorts)
- [ ] 1:1 · 1080×1080 (feed)
- [ ] 16:9 · 1920×1080 (YouTube / site / X)
- [ ] 4:5 · 1080×1350 (Instagram / LinkedIn feed)
- [ ] Agent decides

---

## 3. Audience & goal

**Where it will be posted** *(any)*
- [ ] Instagram Reels
- [ ] TikTok
- [ ] YouTube Shorts
- [ ] X
- [ ] LinkedIn
- [ ] Website hero / landing page
- [ ] Paid ad
- [ ] Pitch / presentation
- [ ] Agent decides

**Who's watching:** ____

**The ONE thing they should remember (one sentence):** ____

**What they should do after:** ____

**CTA text on screen:** ____

**Will most people watch with the sound off?**
- [ ] Yes, design for sound-off (text carries the story)
- [ ] No
- [ ] Agent decides

---

## 4. Brand rules

*Optional. Leave blank to take them from the source's tokens. Anything set here is law.*

**Theme**
- [ ] Dark-first
- [ ] Light-first
- [ ] Agent decides from tokens

**Background (token or color):** ____

**Main accent (one color):** ____

**Second accent, reserved for one moment only**
- [ ] None
- [ ] Use: ____ only for: ____
- [ ] Agent decides from tokens

**Display font:** ____

**UI font:** ____

*(Two faces max. Leave `____` to take them from the tokens.)*

**Texture**
- [ ] Film grain
- [ ] Grid
- [ ] Flat
- [ ] Paper / hand-drawn
- [ ] Other: ____
- [ ] Agent decides

**Brand-specific banned looks:** ____

---

## 5. Copy & claims

**Lines that must be used word for word (tagline, product name styling):** ____

**Where the rest of the copy comes from**
- [ ] Only lines from the site / repo
- [ ] Agent may write new short lines
- [ ] Agent decides

**Numbers & claims policy**
- [ ] Only live-verifiable numbers (agent pulls them and notes the snapshot date)
- [ ] Only numbers I list here: ____
- [ ] Agent decides, but shows me every claim at the shotlist gate

**Things we must NOT say or show:** ____

---

## 6. Story

*Optional. The agent derives the story from the source if blank. Anything filled in is a
starting point: the agent may cut, add or reorder, and must say why in the shotlist.*

**Hook idea (first 2 seconds):** ____

**How the product appears:** ____

**Features to show (each as a real UI action with a cursor)**
1. ____
2. ____
3. ____
- [ ] Agent picks the strongest from the site instead

**Proof number (the one stat):** ____ · **source:** ____
- [ ] Agent proposes options, I pick

**Ending**
- [ ] Logo + CTA
- [ ] CTA, then logo
- [ ] Loops back to the hook
- [ ] Agent decides

**Full-screen type moments** *(one word fills the frame, tiny line under it)*
- [ ] 2–3 full-screen type moments
- [ ] Type stays UI caption throughout
- [ ] Agent decides

**Scene changes**
- [ ] The motif floods the frame: the background flips on the bar
- [ ] One background: scenes shrink, morph or turn into the next object
- [ ] Agent decides

**Background colours for floods (up to 4–5, base first; blank = agent picks):** ____

**The one swing (the single boldest moment — the agent must attempt it):** ____

---

## 7. Look & feel

*Optional. The agent derives the look from the site/codebase if blank.*

**References (links, frames or video paths; the agent takes the grammar, never the content):** ____

**Mood** *(up to 3)*: Confident / Calm / Playful / Premium / Technical / Warm / Bold / Minimal / Energetic / Cinematic / Agent decides

**Energy**
- [ ] Calm and spacious
- [ ] Steady
- [ ] Showreel-fast
- [ ] Agent decides

**Avoid (anything off-brand):** ____

**Motif (one shape in the accent color, recurring, never covering words):** ____

---

## 8. Sound

**Music**
- [ ] Synthesize original music in code
- [ ] Use my track: ____ (path)
- [ ] No music, SFX only
- [ ] Agent decides

**Tempo:** 90 / 110 / 120 / 128 / Other ____ / Agent decides

**Music mood / genre / reference track:** ____

**Sound effects**
- [ ] UI clicks + whooshes on the beats
- [ ] Minimal
- [ ] None
- [ ] Agent decides

**Voiceover**
- [ ] None
- [ ] Yes, script written by the agent
- [ ] Yes, my script: ____

---

## 9. Deliverables

*Always delivered, per format ticked in section 2: `out/<film>-<format>-<W>x<H>.mp4`
plus its `-posting.mp4` copy, `contact.png` and `poster.png`.*

**Poster / thumbnail**
- [ ] Best frame from the film
- [ ] Hook frame
- [ ] Proof-number frame
- [ ] Agent decides

**Anything else:** ____

---

## 10. Gates (do not skip)

1. **Assets:** list what was found in the film's `assets/` and write `docs/style_guide.md`.
2. **Shotlist:** `docs/shotlist.md` on the beat grid, every deviation from this brief, every
   claim, open questions. Every UI action a beat shows must exist in the real product.
   **Wait for my OK before code** (record with `approve.mjs shotlist`).
3. **Animatic** to lock pacing.
4. **Critique:** beats, handoff strips, events, transforms, pop/hold scan, geometry check,
   every format — scored 1–10 from measurements, ≥4 rounds, all 8+, in `docs/review_log.md`.
5. **Render** once the machine checks pass: primary format first, my OK on the render
   (record with `approve.mjs primary`), then the rest, then finalize. Lessons to
   `docs/lessons.md`; engine bugs get worked around in the film folder and reported.

---

### Notes for the agent

- Read the **Source** (section 1) before anything else. Derive whatever the brief leaves blank.
- Brand rules (section 4) are law. Story (6) and look (7) are a starting point — improve
  them and name every change in the shotlist.
- **Agent decides** or untouched `____` means: decide from the source, say what you picked
  and why, ask instead if it changes the message or a claim.
