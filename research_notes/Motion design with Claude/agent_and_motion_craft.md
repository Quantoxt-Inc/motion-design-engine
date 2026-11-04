# Getting good motion design out of an LLM agent, and what reads as good versus generic (as of 2026-11-04)

Evidence labels on every finding:
- **[Measured]**: peer-reviewed or preprint result with a stated method.
- **[Vendor]**: the platform's or a commissioned study about its own product. The method is often thin and the seller has an interest.
- **[Self-report]**: an author's report on their own tool, with no independent replication.
- **[Rule of thumb]**: practitioner or design-system guidance with no measurement behind it.
- **[Opinion]**: a creator's or designer's view.

"(snippet)" means I saw the source only through a search-result summary and could not open the page. Check it before quoting. Kantar, Adobe, Netflix, ElevenLabs docs, m3.material.io, 3Play, X articles and artofstyleframe all blocked or failed direct fetching.

## Agent direction: what improves agent-made motion, and how to give an agent taste

### Takeaway
The strongest measured gains come from loops that give the agent a machine-readable failure report from the rendered result. Vision models read appearance from frames far better than they read motion, so stills can judge layout and message, while timing should be judged by numbers. No study I found measures taste methods (style tokens, shot grammars, reference frames) on agent-made motion. All of that evidence is self-reported or opinion.

### Cited Findings
**Verification loops**
- [Measured] MoVer gives an LLM a first-order-logic verification program for spatio-temporal properties of SVG motion graphics (direction, timing, relative position). Failed predicates go back to the LLM. Correct on 58.8% of test prompts with no iteration, 93.6% with up to 50 correction iterations. The dataset is 5,600 synthetic prompts, and it tests whether the motion matches the prompt, not whether it is good. — [MoVer, arXiv 2502.13372](https://arxiv.org/abs/2502.13372)
- [Measured] Manim generation: feeding renderer errors plus API docs back to the model took GPT-4.1 from 68.6% visual similarity and 77% render success to 82.8% and 94% after three attempts. Mean visual similarity also rose across strategies. Spearman correlation between code similarity and visual similarity weakened as loops were added (0.817 to 0.706), which the authors read as different code rendering similar video. — [arXiv 2604.18364](https://arxiv.org/html/2604.18364v1)
- [Measured] A vision-language judge watching the rendered video agreed with human labels 87.8% of the time. A text-only judge reading the code agreed 69.1%. Questions are 4 to 12 true/false checks per scenario, and the binary reward (all must pass) beat partial credit in the paper's ablation. Cost was about 579 s versus 296 s per training step. — [SimuScene, arXiv 2602.10840](https://arxiv.org/html/2602.10840v2)
- [Measured] (snippet) ArtifactsBench: 1,825 tasks, a multimodal referee scoring code, visuals and interaction, reported as strongly aligned with expert judgment. — [arXiv 2507.04952](https://arxiv.org/pdf/2507.04952)

**What vision models can and can't read**
- [Measured] Animation2Code (1,069 video-to-web-animation pairs): appearance similarity reached 0.84 (GPT-5.4), 0.82 (Claude Sonnet 4.6) and 0.80 (Gemini 3 Flash), while temporal similarity stayed at or below 0.31 for every setting. Raising input from 2 to 16 fps barely helped (Gemini 0.295 to 0.321). Iterative refinement on Qwen3-VL-8B lifted temporal only from 0.23 to 0.28, with most of the gain in the first round. Fine-tuning made both scores worse. Caveats: this is reconstruction rather than original creation, its tracker is noisy on small, fast or low-texture elements, and the paper's text and table disagree on Gemini's best score (0.27 vs 0.31). — [arXiv 2606.28593](https://arxiv.org/html/2606.28593v1)
- [Measured] TOMATO (ICLR 2025, 1,484 questions on 1,417 videos, covering action count, direction, rotation, velocity and shape trend): the best model scored 37.9%, a 57.3-point gap to humans. Models recognize events in isolated frames but fail to read frames as a continuous sequence. These are 2024-25 models. — [TOMATO](https://proceedings.iclr.cc/paper_files/paper/2025/hash/16ba99f25a235f1100a4014d71d34ad8-Abstract-Conference.html); [arXiv 2410.23266](https://arxiv.org/abs/2410.23266v1)

**Practitioner workflows**
- [Self-report] claude-motion: one JSON timeline of named beats read by scenes, sound and review. The agent reviews a contact sheet with one timestamped frame per beat, checking collisions, clipping, holds, safe area and phone readability. Its numbers are `bezier(0.16, 1, 0.3, 1)` for entrances, exits at half the duration and 0.09 s between words. It recommends low effort for storyboarding and high for review, with no measurement. — [claude-motion](https://github.com/whaleyxbt/claude-motion)
- [Self-report] extreme-motion-design: a clean-context subagent that never saw the code retells the film's message from the contact sheet alone and marks each frame PASS or FIX. It returned 16 of 21 frames as FIX. It caught a checklist scene that contradicted itself and a clipped accent, and it also flagged mid-transition frames that were not real defects. The author says rhythm and feel still need a human. — [extreme-motion-design wiki](https://github.com/dev-isaacmello/extreme-motion-design/wiki)
- [Self-report] The same project scores a piece 0-100 against a reference video: itself 100, a same-brief reel made without the reference 38, unrelated videos 23-24. It also runs a generic-design meter that counts signals such as near-black plus one accent, giant condensed headings and identical composition across scenes. The meter warns and does not gate, and its thresholds come from a handful of videos. — [same source](https://github.com/dev-isaacmello/extreme-motion-design/wiki)
- [Rule of thumb] A mandatory render, ffmpeg frame extraction, inspect, fix loop before delivery. — [claude-remotion-skill](https://github.com/haidrrrry/claude-remotion-skill)
- [Rule of thumb] HyperFrames packages the loop as plan, write HTML, wire seekable animation, add media, lint, preview, render. It uses frame-by-frame capture with FFmpeg, the same pure-function-of-time idea as this factory's render contract. — [HyperFrames](https://github.com/heygen-com/hyperframes)
- [Opinion] (snippet) AI motion graphics mostly fail on pacing, and Remotion from a lazy prompt reads as a slideshow. — [van Horn, X](https://x.com/mvanhorn/article/2063624356484501832?lang=en)
- [Opinion] Unfilled decisions default to the model's habits, so the brief is the problem and not the engine. Without a recurring element, beats drift into a slideshow. — [Artimind](https://aiartimind.com/how-to-make-motion-graphics-with-claude-opus-5-5/)

### Inferences
- Split the checks by what each judge can see. Stills and vision models judge layout, message, hierarchy and brand. Numbers judge timing, easing and sync. A vision model's approval of "motion quality" from a strip is weak evidence, given the temporal scores above. The factory's 1-10 "motion quality" score should be fed by measurements, which AGENTS.md already demands.
- Higher frame rates for vision review are unlikely to pay off. 2 fps to 16 fps moved Animation2Code by about 0.03.
- Adopt two self-reported ideas cheaply and treat them as experiments. The first is a blind retell critic that never sees the code or the brief, so it tests the message rather than compliance. The second is a reference-similarity score used as a warning only.
- The steepest gain seems to come early (Animation2Code's first round), though MoVer's 50 iterations also kept adding value for correctness. A budget of about 4 critique rounds is reasonable for taste, and predicate fixes can run longer because they are cheap and objective.
- A binary all-must-pass gate beat partial credit in SimuScene's RL setting. That is weak support for gates over averaged scores, and only by analogy.

### Gaps
- No controlled study compares storyboard-first versus prompt-first, or style tokens versus none, for agent motion.
- Nothing measured on contact sheets versus other frame layouts. Frame-order effects are studied only in general video benchmarks.
- Two X articles returned HTTP 402, including a claimed full course on Opus 5.5 motion studios. A summary of it mentions a 1-10 rubric on 3-5 stills per shot with three or more rounds, which I could not verify. — [0xMovez, X](https://x.com/0xMovez/article/2104216919033192746)

## Checks: how a program can score motion quality

### Takeaway
Programs can reliably catch defects: collisions, pops, sync offset, reading time, flashes and loudness. No validated metric I found scores "good motion". Use research metrics for rhythm and reference similarity as warnings, not gates.

### Cited Findings
- [Measured] Main factors of visual pace are shot length and motion energy, and a pace function can be compared with an audio tempo function. Results are described as preliminary, and the pace function builds on Adams et al. — [Bates & Jhala, AAAI-14 workshop](https://cdn.aaai.org/ocs/ws/ws1277/8862-38046-1-PB.pdf)
- [Measured] Tempo computable from motion and shot length, and editing patterns classifiable as metric, accelerated, decelerated or free. — [Curtin thesis](https://espace.curtin.edu.au/handle/20.500.11937/2625?show=full) (snippet)
- [Measured] Average shot length says nothing about temporal structure, so treat cuts as a point process. — [Widescreen Journal](https://widescreenjournal.org/wp-content/uploads/2022/08/formatted-cutting-rates.pdf) (snippet)
- [Measured] Cutting et al. measured 160 English-language films from 1935 to 2010: shots got shorter and shot-length fluctuation moved toward a 1/f pattern close to human attention. Cutting says the variation pattern is independent of the mean. These are narrative features, not ads or shorts. — [i-Perception 2011](https://journals.sagepub.com/doi/reader/10.1068/i0441aap); [PMC paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC3485803/); [National Geographic](https://www.nationalgeographic.com/culture/article/100225-foxnews-science-of-hollywood-films-chaos-theory) (snippets)
- [Measured] "Visual Rhythm and Beat" defines visual beats as motion patterns that can be shifted in time, with visual impact envelope and tempogram features parallel to audio. — [Davis & Agrawala, CVPR-W 2018](https://openaccess.thecvf.com/content_cvpr_2018_workshops/w49/html/Davis_Visual_Rhythm_and_CVPR_2018_paper.html) (snippet)
- [Measured] A rhythmic harmony score aligns extracted audio and visual beats, with tolerance windows for perceptual delay. — [arXiv 2506.07076](https://arxiv.org/pdf/2506.07076) (snippet)
- [Measured] Motion similarity method: track points with CoTracker3, score each tracklet pair by displacement direction (cosine) and magnitude ratio, then aggregate with Chamfer-style matching. — [Animation2Code](https://arxiv.org/html/2606.28593v1)
- [Measured] A/V synchrony perception: lab detection as low as 20 ms, but tolerance above 200 ms in other experiments. Dixon & Spitz: a hammer on a peg went undetected from about 75 ms audio lead to 188 ms audio lag, and a narrator from about 131 ms lead to 258 ms lag. Audio-lead threshold 111 ms for a static disc, 79 ms for a moving disc with a descending tone. Integration windows are narrower at faster tempo (about 200 ms at 60 BPM, about 150 ms at 120 BPM). — [Eg & Behne 2015](https://www.frontiersin.org/articles/10.3389/fpsyg.2015.00736/pdf)
- [Self-report] Numeric gates in use elsewhere: flashes max 3 per second, true peak max -1.0 dBTP (the other toolkit: under -2 dBFS), -14 LUFS, single-frame pops, loop seam, contrast (2.9:1 flagged as low), text below a format-specific minimum, 24x24 grey thumbnails for scene similarity. — [extreme-motion-design](https://github.com/dev-isaacmello/extreme-motion-design/wiki); [claude-motion](https://github.com/whaleyxbt/claude-motion)
- [Rule of thumb] Pacing buckets of slow, moderate, fast and hyperactive from cuts per minute are heuristic thresholds, not validated. — [oximedia-scene](https://docs.rs/crate/oximedia-scene/0.1.6/source/src/pacing.rs) (snippet)

### Inferences
These are proposed checks. None is validated as predicting quality.
- **Sync tolerance at 30 fps (from the Dixon & Spitz window):** an impact sound should land within about 2 frames ahead (75 ms) and about 5 frames behind (188 ms). People notice audio arriving early sooner than late, so when in doubt place it on or just after the visual hit. Faster tempo tightens this. The factory's onset measurement can report signed offset per cue instead of a single pass or fail.
- **Reading time:** flag any text with on-screen time under 0.25 s per word (from 238 wpm, below), plus entry time. It needs a perceived-readiness margin, which I have no source for.
- **Simultaneity:** the share of elements whose motion starts in the same frame. This targets the most repeated tell ("everything at once"). It is cheap to compute from anchors or scene tables.
- **Easing variety:** a histogram of settle durations and curve or spring types across animated properties. One spike means a single default was used everywhere. It also needs a ceiling, since brand motion asks for a small vocabulary, so too many values is also a fault.
- **Cut rhythm:** report the coefficient of variation of inter-cut intervals and the metric/accelerating/decelerating/free pattern, per section. A film locked to bars can read as metric throughout. The rule "accelerate into the end card" is checkable this way.
- **Motion energy curve:** plot the existing holds meter over time, then test for loud/quiet/loud alternation and a climb before the end card. This extends `holds.mjs` rather than adding a tool.
- AGENTS.md notes the meter misses thin type and dark-on-dark motion. Tracklet-based motion from CoTracker3 could cover that but is noisy on the same small, low-texture elements, so it may not solve this.

### Gaps
- I found no paper validating a program score against human ratings of motion graphics quality specifically. ArtifactsBench is the nearest, for interactive web artifacts.
- No saliency study of kinetic typography or ad text turned up. I did not get to this adequately.
- No ITU lip-sync tolerance source appeared. Eg & Behne's review is the source used here.

## Professional craft: what senior designers name, with numbers

### Takeaway
The durable numbers come from product UI systems (100-500 ms), not film or ad motion, so use them for UI objects inside a film and not as a general film timing rule. Frame-count rules are widely repeated but I found no authoritative source. Real senior-practitioner writing was the weakest part of this search.

### Cited Findings
**Duration**
- [Rule of thumb, with a partial research basis] 100 ms for simple feedback, 200-300 ms for substantial screen changes, 100-400 ms overall, 400 ms is very slow and about 500 ms drags. Entrances run slightly longer: 300 ms in, 200-250 ms out. Only the 100 ms link has research behind it; the rest NN/g presents as practitioner judgment. — [NN/g](https://www.nngroup.com/articles/animation-duration/)
- [Rule of thumb] Material 3: short tokens 50/100/150/200 ms, long2-4 at 500/550/600 ms, from third-party ports rather than the official page. Curves: standard (0.2, 0, 0, 1), emphasized decelerate (0.05, 0.7, 0.1, 1), emphasized accelerate (0.3, 0, 0.8, 0.15). Sources disagree on plain "emphasized", which is officially a multi-segment path by my recollection. — [hydrolysis-m3 tokens](https://docs.rs/crate/hydrolysis-m3/latest/source/src/theme/motion/tokens.rs); [skills.lc M3 file](https://www.skills.lc/shelbeely/Shelbeely-Agent-skills/shelbeely-shelbeely-agent-skills-skills-material-design-3-motion-skill-md)
- [Rule of thumb, secondhand] Attributed to Emil Kowalski: UI under 300 ms, button feedback 100-160 ms, tooltips 125-200 ms, dropdowns 150-250 ms, never ease-in, never `scale(0)` entrances, strong ease-out (0.23, 1, 0.32, 1). These come from skill files summarizing his course, not his own writing. — [emilkowal-animations skill](https://skills.cat/skills/mrmps/smry/emilkowal-animations) (snippet)

**Springs**
- [Rule of thumb, from Apple's engineering rationale] Springs are the only type that preserves position and velocity continuity from an arbitrary initial velocity. Set perceptual duration first, then bounce: 0 smooth and best general default, about 0.15 brisk tail, about 0.3 noticeably bouncy, above about 0.4 exaggerated for UI. Stiffness = (2π / duration)², with mass 1. — [Apple WWDC23](https://developer.apple.com/videos/play/wwdc2023/10158/)
- My fetched summary garbled the damping formula. For bounce ≥ 0 the form that gives critical damping at bounce 0 is damping = (1 - bounce) × 4π / duration. Verify before coding it. This derivation is mine.

**Easing, overlap, hierarchy**
- [Opinion] School of Motion: default easy ease is rarely the right fit, and the graph editor is where you shape what happens between keyframes (a burst then an abrupt stop, text that overshoots then snaps). The speed graph controls acceleration and the value graph controls path. — [School of Motion](https://www.schoolofmotion.com/tutorials/graph-editor-after-effects)
- [Opinion] Control should be specified at curve level, for example asking for more out-point influence on a Y-axis ease rather than asking for "bouncier". — [InVision, crafting easing curves](https://www.invisionapp.com/blog/crafting-easing-curves/) (snippet)
- [Opinion] Timing and spacing, squash and stretch, and overlapping action are named as the route to polish. — [School of Motion, Blender principles](https://schoolofmotion.com/blog/animation-principles-blender) (snippet)
- [Opinion] Secondary elements lag the primary motion and overshoot when the main body stops, with keyframes offset a few frames. — [School of Motion, 2D mistakes](https://schoolofmotion.com/blog/new-to-2d-character-animation-here-are-the-most-common-mistakes-and-how-to-avoid-them) (snippet)
- [Opinion] Willenskomer's 12 UX in Motion principles (easing, offset and delay, parenting, transformation, value change, masking, overlay, cloning, obscuration, parallax, dimensionality, dolly and zoom) depart deliberately from Disney's. Offset signals which elements are related. — [UX in Motion Manifesto](https://medium.com/ux-in-motion/creating-usability-with-motion-the-ux-in-motion-manifesto-a87a4584ddc) (snippet)
- [Opinion] Motion lifts an element to the top of the hierarchy, so it has to be rationed. — [Adobe](https://blog.adobe.com/en/publish/2019/06/19/designing-animation-six-principles-using-animation-ux) (snippet)
- [Opinion] CSS `ease` everywhere carries no brand voice, and speed, weight and direction shape how a brand feels. — [UI/UX Atlas](https://uiux-atlas.pages.dev/lessons/motion/motion-design-language-and-brand-motion-identity) (snippet)

**Frame counts (weak sources)**
- [Rule of thumb] Anticipation 2-4 frames of reverse motion, offset of secondary elements 2-4 frames at 24 fps per hierarchy level, text reveals 15-25 frames, logos 30-60, transitions 10-20. These are agent-skill pages, not studios. — [video-motion-graphics skill](https://playbooks.com/skills/dylantarre/animation-principles/video-motion-graphics) (snippet)
- [Rule of thumb] A tutorial example at 24 fps places anticipation on frame 7, overshoot on 11 and settle on 19. It is one worked example, not a rule. — [Lynda](https://origin-www.lynda.com/3D-Animation-tutorials/Anticipate-overshoot-head/480958/5025772-4.html) (snippet)

**On-screen reading**
- [Measured] Adult silent reading in English averages 238 wpm for non-fiction and 260 for fiction, over 190 studies. Participant counts differ between sources (17,887 vs 18,573). — [Brysbaert 2019](https://www.Gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf); [BPS](https://www.bps.org.uk/research-digest/most-comprehensive-review-date-finds-average-persons-reading-speed-slower) (snippets)
- [Measured] Comprehension fell as subtitle speed rose across 12, 20 and 28 characters per second in an eye-tracking study. — [Applied Psycholinguistics](https://resolve.cambridge.org/core/journals/applied-psycholinguistics/article/why-subtitle-speed-matters-evidence-from-word-skipping-and-rereading/A7DB0CBF5910353143738CF9C1721317) (snippet)
- [Rule of thumb] Netflix-derived limits, conflicting across sources: 20 cps for adult English and 17 for children's, or 17 for adult and 13 for children's in other languages. Minimum 5/6 s, maximum 7 s per subtitle. — [subtitle checker](https://www.bookwriter.vip/subtitle-reading-speed-checker); [Middlebury](https://www.middlebury.edu/institute/advancing-your-career/career-guide/top-three-video-subtitling-mistakes-beginners-make) (snippets)
- [Vendor] TikTok advises "5-10 words per second" for on-screen text. That is 300-600 wpm, 1.3 to 2.5 times the measured average. It conflicts with the reading research, and I would not use it as a floor. — [TikTok creative best practices](https://ads.tiktok.com/resources/help/article/creative-best-practices)

### Inferences
- Film and UI timing should not be merged. NN/g's numbers are about interface waiting, where a user is trying to get something done, while a film's viewer is there to watch. Use them for simulated UI inside the film (clicks, toggles) and let beat-grid choreography decide the rest.
- Apple's duration and bounce pair is a better interface for an agent than stiffness and damping, because both numbers are perceptually named. For reference, the factory's 300/34 spring works out to about 0.36 s perceptual duration and damping ratio about 0.98. A mapping helper could make shot lists read "0.4 s, bounce 0.15".
- The exit-is-shorter rule appears in NN/g (about 67-83% of the entrance) and claude-motion (50%). Take 50-80%, a range and not a law.
- The factory's overlap, one-owner and hinge rules go beyond anything I found in the public skills, so its bigger risk is in sameness of defaults than in missing principles.

### Gaps
- I found no strong writing from named senior motion directors on what separates senior work. Motionographer returned nothing. Tomasz Kaye's "Seven Commandments" and Adobe's "Redesigning the 12 Principles" were found but would not open.
- No measured data on Disney principles in type or UI motion, and no measured preference data on easing variety.
- Kinetic-type-specific stagger values have only one source (claude-motion's 0.09 s between words).
- Material's official tokens page would not load, so values above are from third-party ports.

## Fashionable styles and the tells of AI-made motion

### Takeaway
The tells are consistent across sources but come from opinion, not viewer studies. They cluster into defaults (font, palette, drawn icons), simultaneity, and no held resolution. Trend claims are blog-grade. The counter-trend toward grain and imperfection carries a risk, as it is now itself a cheap default.

### Cited Findings
**Tells (all opinion or self-report)**
- Hue-shifting or purple-cyan gradients, glassmorphism with glow, decorative particles, everything moving at once with fade plus scale on a linear curve, constant bouncing or orbiting that never settles, no held final frame, and generic copy like "Unleash" and "seamless". — [Artimind](https://aiartimind.com/how-to-make-motion-graphics-with-claude-opus-5-5/)
- Invented chart numbers, the default font, and self-drawn icons and illustrations. The author's line is that Claude animates well but draws badly. — [Charlie Hills](https://charliehills.substack.com/p/5-fixes-for-claude-motion-graphics)
- Every element animating in at the same moment with the same easing, and same archetype, layout and motion across pieces. — [Motion Design skill](https://www.skillsdirectory.com/skills/blixvip-motion-design) (snippet)
- Near-black background plus one accent, giant condensed headings, and identical composition across scenes, as counted by a generic-design meter. — [extreme-motion-design](https://github.com/dev-isaacmello/extreme-motion-design/wiki)
- Without brand assets the model fills gaps with its own colors and fonts. — [Everything Product Education](https://everythingproducteducation.com/create-motion-graphic-videos-with-claude/) (snippet)

**Style trends (mostly marketing blogs)**
- Kinetic type as hero content rather than decoration, and tooling support: After Effects 26.0 animates multiple variable font axes per layer. One analysis rates this trend as well supported and tactile texture as a matter of taste with weak data. — [Art of Styleframe](https://artofstyleframe.com/blog/motion-graphics-trends-2026-sources/) (snippet)
- Grain, paper, collage and analog nostalgia as a counter-movement to AI polish. — [Envato](https://elements.envato.com/learn/motion-design-trends); [Tangence](https://www.tangence.com/blog/top-motion-graphic-trends-in-2026-every-brand-should-know/) (snippets)
- [Vendor] TikTok recommends going lo-fi and avoiding glossiness, and claims about 3.3x more actions for "TikTok First" ads versus others (2022 study by Marketcast). Note this is ads made to fit the platform, and its advice includes featuring people. It does not test motion graphics. — [TikTok Creative Codes](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf)

### Inferences
- Some of this factory's own rules sit near listed tells. Dark ground plus one accent and giant single words are named as generic signals by that meter, yet "one accent" and "full-screen type" are house rules here. They are not wrong, but a film using all of them with a default face will read as the genre. The brief's palette and face are what have to carry the difference.
- Some "cures" create new tells. CSS staggered reveals are offered as a fix for slop by [Flowtivity](https://flowtivity.ai/blog/claude-animations-without-image-gen/) (snippet), but a uniform stagger on everything is just simultaneity with a constant delay. I have no source calling this out.
- The most defensible anti-tell moves here are real data, real assets, a chosen face and one motif, because they remove defaults rather than decorating over them.

### Gaps
- No viewer or designer perception study on AI-motion tells. All of it is creator commentary, some of it selling the fix, as with paywalled substacks and skills.
- No Motionographer-level commentary on AI motion surfaced.

## Audio: synthesized scores, AI music tools, beat sync, SFX, voiceover

### Takeaway
I found no comparison of synthesized versus AI-generated music on watch time or perceived quality. The practical trade-off is control versus richness. Synthesis gives exact timing. Current AI tools mostly lack a documented BPM parameter, so plan to detect the beats of whatever comes back and fit picture to it.

### Cited Findings
- ElevenLabs Music composition plans: up to 30 chunks, 3-120 s each, 3 s to 10 min overall, with per-chunk styles. `respect_sections_durations` enforces exact chunk lengths but is **ignored on music_v2 and v2_5**, so exactness needs a v1 model. No BPM parameter is documented. "120 BPM" goes in as style text. `force_instrumental` guarantees instrumental output in prompt mode. `with_timestamps` gives word timestamps. Inpainting allows ranges down to 50 ms. — [ElevenLabs skills API reference](https://github.com/elevenlabs/skills/blob/main/music/references/api_reference.md); [composition plans](https://elevenlabs.io/docs/eleven-api/guides/how-to/music/composition-plans) (snippet)
- Lyria 3: Clip (30 s) and Pro preview (full songs), MP3 or WAV, in Google's docs. Third parties list a "Lyria 3.5", so check model IDs. I found no official tempo parameter, and outputs are described as nondeterministic. A skill listing claims precise BPM and key control for Lyria, which I could not confirm. — [Google docs](https://ai.google.dev/gemini-api/docs/models/lyria-3-pro-preview) (snippet); [Stream](https://getstream.io/blog/gemini-lyria-ai-music/) (snippet); [Music Generation skill](https://mcpmarket.com/tools/skills/music-generation) (snippet)
- Suno has no official public API according to community tools, and access goes through unofficial clients, which is risky for production. Not confirmed from Suno itself. — [suno crate](https://docs.rs/crate/suno/0.5.7) (snippet); [wavespeed review](https://wavespeed.ai/blog/audio-and-voice-models/lyria-3-5-api-review/) (snippet)
- ACE-Step is wrapped with explicit `--duration --bpm --key --variations` flags in one Claude toolkit (free through its cloud API or about $0.05 self-hosted), alongside ElevenLabs or Qwen3-TTS voiceover and `sfx.py` presets. Its timing appears to be set manually in a config step, and the docs don't describe audio-derived scene timing. — [claude-code-video-toolkit](https://github.com/digitalsamba/claude-code-video-toolkit)
- A Claude skill ties Suno prompts to the visual story and uses a transcription script for timestamps and a beat-synced editor. — [sketch-to-video-skill](https://github.com/tomc98/sketch-to-video-skill) (snippet)
- [Self-report] claude-motion's sound engine is synthesized and event-driven from the same beat timeline, with -14 LUFS and true peak under -2 dBFS. — [claude-motion](https://github.com/whaleyxbt/claude-motion)
- [Rule of thumb] Align the strongest part of a sound to the frame where motion finishes or changes direction. A short impact after a whoosh gives a landing. Distinguish beat-based sync (repeating grid) from cue-based sync (hits, reveals). Use a small kit of about one whoosh, one hit, one tick. Build sound around acceleration, contact and settling rather than a generic effect per transition. — [Cursa](https://cursa.app/en/page/audio-and-final-rhythm-using-sound-to-support-motion); [Sonilo](https://sonilo.com/ai-music/whoosh-sound-effect-guide) (snippets)
- [Measured] Integration windows narrow at faster tempo, about 150 ms at 120 BPM. — [Eg & Behne 2015](https://www.frontiersin.org/articles/10.3389/fpsyg.2015.00736/pdf)

### Inferences
- Keep synthesis as default for films where cuts drive the score, and treat AI music as an option for richer beds. The workflow must flip for AI tracks: generate, run onset and beat detection, write the grid from the track, then lock cuts. The factory's "grid first from BPM" rule cannot be assumed, because a prompted "120 BPM" isn't guaranteed.
- A hybrid may be the best of both: an AI bed under a synthesized, sample-accurate SFX layer. No source tests this.
- Licensing and provenance for AI music need a human check before commercial use.
- An agent still cannot audition. Measured sync says nothing about whether a track is any good, so AGENTS.md's "ask a human to listen" stands for every option.

### Gaps
- No measurements on AI versus synthesized scores in viewer outcomes.
- I did not verify ElevenLabs TTS character timestamps or WhisperX alignment in this pass. Those searches returned only music docs, so voiceover-to-picture alignment remains unanswered here.
- Stable Audio and open-model licensing: nothing found.
- No primary source on sound-first placement (pre-lap). Search results were SFX-vendor blogs.

## Short-form performance data: pacing, hooks, captions, sound-off

### Takeaway
Hook timing has real but mostly seller-provided support, and several widely repeated stats are distorted. Sound-off figures are old and depend on place and platform: design to work muted and also reward sound. I found no peer-reviewed proof of an optimal cut rate.

### Cited Findings
**Hooks and early seconds**
- [Vendor] TikTok: 90% of ad recall impact and 80% of awareness impact is captured within 6 seconds (TikTok "Value of View" analysis, 2020). Blogs and some search summaries swap these numbers. — [Creative Codes](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf)
- [Vendor] Same document (Lumen 2021): suspense early gives +16% watch time, surprise gives 1.7x view-through rate, and emotion gives 1.7x awareness. Neuro-Insight 2022 is cited as finding fast scene changes and faster music help attention and memorability, without figures in the document. — [Creative Codes](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf)
- [Vendor] Prioritize the hook in the first 6 seconds, introduce the proposition within 3 seconds, and use transitions, stickers and graphics to retain view time. — [TikTok help](https://ads.tiktok.com/resources/help/article/creative-best-practices)
- [Measured] Teixeira, Wedel & Pieters (JMR 2012; 28 ads, 50 viewers, 250 ms sampling, facial coding plus eye tracking plus zapping): level of surprise most affects attention concentration, while velocity of joy most affects retention. Advice: open with surprise, then joy, and alternate rather than sustain. Older, small, pre-short-form. — [Tilburg](https://research.tilburguniversity.edu/en/publications/emotion-induced-engagement-in-internet-video-ads/); [HBS](https://www.library.hbs.edu/working-knowledge/creating-online-ads-we-want-to-watch) (snippets)
- [Vendor] Facebook-Nielsen 2015: viewers of 3 seconds or less showed 47% lift in ad recall, 32% in awareness and 44% in purchase intent. This is a lift among short viewers, not "47% of campaign value in the first three seconds" as it is often repeated. The "74% in ten seconds" companion stat has no primary source I could find. — [Marketing Dive](https://marketingdive.com/news/brand-lift-happens-in-less-than-1-second-of-video-study-finds/377333); [MarTech](https://martech.org/even-brief-video-views-drive-brand-lift-facebook-nielsen-study-finds/) (snippets)
- [Vendor] Google ABCD validated by Kantar across about 11,000 ads scored by AI in a month: 30% lift in short-term sales likelihood and 17% in long-term brand contribution. Scoring ran through Kantar's Link AI, so this appears to be predicted likelihood rather than observed sales. I could not open the method. — [Kantar](https://www.kantar.com/industries/technology-and-telecoms/validating-googles-abcd-framework-with-the-power-of-artificial-intelligence); [Google](https://business.google.com/en-all/think/future-of-marketing/youtube-video-ad-creative/) (snippets)

**Captions and sound**
- [Vendor/survey] Verizon Media and Publicis (2019): 69% watch with sound off in public, 25% in private. — [3Play](https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/) (snippet)
- [Self-report, dated] "85% silent" is from 2016 publisher reports on Facebook, ranging 50-90% by publisher, and is not a Meta statistic or current. — [Digiday](https://digiday.com/media/silent-world-facebook-video/) (snippet)
- [Unverified] "Captions lift view time 12%" is attributed to both Facebook and Verizon/Publicis in different places. I found no primary. — [Beey](https://www.beey.io/en/captions-increase-viewership-accessibility-and-reach-23486/) (snippet)
- [Vendor] TikTok claims sound-on matters: 90% of users say sound is vital, 73% would stop and look at a sound-on ad (Kantar 2021), and 55% lift in communicating new information. Sample sizes for one study were 138 and 148 UK users. Third parties quote the "vital" figure as 88%. — [Creative Codes](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf); [Stackmatix](https://www.stackmatix.com/blog/tiktok-creative-best-practices-2026)

**Pacing and retention**
- [Measured] (snippet) Salminen 2024 regresses e-commerce TikTok ad engagement on length and tracks retention by quartile, with a steep drop between view and 25%. Only one account, and I couldn't confirm any pacing coding. — [ACM](https://dl.acm.org/doi/pdf/10.1145/3648188.3677048)
- [Unverified, do not use] Vendor blogs offer "pattern interrupt every 4 s gets 58% vs 41% retention" and "72% average retention from a 50,000-video study", with no method. — [Shortzly](https://shortzly.com/blog/short-form-video-retention-strategies); [Kinovela](https://kinovela.com/insights/short-form-video-retention-benchmarks) (snippets)
- A 9.2M-video TikTok data-donation study addresses engagement but not editing pace. — [Zannettou et al.](https://arxiv.org/pdf/2301.04945) (snippet)

### Inferences
- Design a motion film for both states. Silent, the message must be fully on screen. With sound on, sound adds to it. For a product film "muted-readable" is a hard requirement; a "needs audio" beat is a failure.
- Use a hook target of about 3 s for what it is and about 6 s for why to care. The factory's 2 s hook rule is stricter than any source requires, which is defensible but not evidence-backed.
- Surprise-first then alternate matches AGENTS.md's loud/quiet/loud rule, from a small older study. That is real but modest support.
- The TikTok document has a distribution disclaimer despite being publicly hosted. Cite rather than reproduce it if these notes get published.

### Gaps
- No primary Meta sound-off or caption data found.
- No peer-reviewed study linking cuts per minute to retention in short-form, and no ads cuts-per-30-seconds data.
- TikTok's underlying reports (Value of View 2020, Lumen 2021) are not public in full, so methods can't be checked.
- Nothing separates motion-graphics ads from live-action or UGC, so all of this may not transfer. Much of it favors people on camera.
