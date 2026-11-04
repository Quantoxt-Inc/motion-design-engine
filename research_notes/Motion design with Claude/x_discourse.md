# What people on X are doing with Claude and coding agents for motion design (as of 2026-11-04)

**How this was collected, and its limits (read first).**
- Read-only, in the in-app browser. No account actions. Engagement figures are the snapshot on 2026-11-04 (r = replies, l = likes, b = bookmarks, v = views).
- **I watched no video.** Every statement about what a clip looks like comes from the post text or from replies. "Demonstrated" below means only that a video is attached and the author says what made it. Quality is unverified.
- The browser pane was hidden, so X rendered only a few results per search (usually 2 to 12) and reply threads mostly did not load. Reply coverage is therefore thin: 1 thread loaded well (beamnxw) and a few loaded a handful of replies.
- X returned "Something went wrong" on several searches and posts partway through (likely rate limiting). I slowed down and did not work around it. Some queries returned nothing usable, including kinetic typography and three.js. The Latest tab was tried once and returned noise.
- Star counts, view counts, costs and times are the posters' claims unless stated. None were checked against GitHub. Repo descriptions are the posters' descriptions. I did not open or run any repo.

## Which creators and posts get the most traction, and what was shown?

### Takeaway
Reach splits three ways. Official and vendor launches get the most views. Repo listicles get the most bookmarks. Actual films by individuals are far smaller, apart from a Sept 25 to Oct "showreel prompt" wave and a few one-off demos. Most high-engagement posts are curation rather than original work.

### Cited Findings
**Launches and vendors**
- Anthropic launched Claude Motion and Claude Dashboards in beta on Oct 8, pitched as turning ideas into animated explainers; video attached (1,234r, 60,480l, 39,611b, 11.49M v) — [@claudeai](https://x.com/claudeai/status/2108271552991252810)
- Higgsfield launched Katana the same day, described as "powered by Claude Motion": upload a reference and get editable motion graphics, available in Claude via its MCP (7,737l, 2.45M v) — [@higgsfield](https://x.com/higgsfield/status/2108294775644585998)
- OpenDesign Motion launched Oct 16 as an open-source alternative that works with any agent or model; it says its launch video was made in the tool (1,757l, 303K v) — [@OpenDesignHQ](https://x.com/OpenDesignHQ/status/2111023212129829086); [@tuturetom](https://x.com/tuturetom/status/2111044476273910123)
- Raylight 2.0 launched Nov 3; see the editing section (565l, 271r, many of them giveaway comments) — [@cy_burns](https://x.com/cy_burns/status/2117633106366632007)
- Scenario's "Kinetic Film" Claude skill claims to reverse engineer Katana: Claude writes, animates and cuts to the beat, and Scenario supplies music and SFX (2,482l, 3,976b, 129K v; brand repost 1,876l, 147K v). The author says Katana influencers promised the setup in exchange for comments and sent only a landing page — [@emmanuel_2m](https://x.com/emmanuel_2m/status/2115446592236823031); [@Scenario_gg](https://x.com/Scenario_gg/status/2115809258105115074)
- midudev's post on HyperFrames: skill that makes video from HTML/CSS/JS, integrated editor, open source, works in Claude, Cursor, Codex and Gemini (2,809l, 91K v) — [@midudev](https://x.com/midudev/status/2110008983180198035)

**Actual work (video attached, not watched)**
- ajith_io, the one-sentence 15-second showreel prompt on Opus 5.5 (4,195l, 4,820b, 651K v). Others credit the prompt idea to @stephanlivera; I did not find his original post — [@ajith_io](https://x.com/ajith_io/status/2103449416325890146); [credit reply](https://x.com/techysfrenchys/status/2103480755464642986); [@rendesr](https://x.com/rendesr/status/2103395846578676116); [@tolgayhickiran](https://x.com/tolgayhickiran/status/2103619422128935120)
- timkochjar, a demo video with Claude Code and Remotion (Aug 25; 2,663l, 3,408b, 237K v). He says it was not an easy task, and that he used no motion skills because he did not know they existed — [@timkochjar](https://x.com/timkochjar/status/2092278549679886507); [reply](https://x.com/timkochjar/status/2092643609237447121)
- jasondoesstuff (Apr 1): 3-step recipe, have Claude write a design-system.md from your app, install Remotion, animate your app's interactions from that file (2,664l, 6,113b, 240K v). Earliest high-traction workflow I found — [@jasondoesstuff](https://x.com/jasondoesstuff/status/2039444150743867561)
- finnardley, flat-vector explainer plus a full long-form prompt, shared in the post (1,641l, 2,925b, 88K v). The most technically specific post I found; details in the techniques section. "Killed the infographics show" framing is hype — [@finnardley](https://x.com/finnardley/status/2117390487804068334)
- francescoinweb3, staged file workflow plus a 24s voxel explainer of it (2,071l, 3,771b, 162K v; 708l; 201l) — [post 1](https://x.com/francescoinweb3/status/2111393917899808880); [post 2](https://x.com/francescoinweb3/status/2111190424647782538); [post 3](https://x.com/francescoinweb3/status/2113585622317244526)
- Self-described motion designer mhdy3d says Opus 5.5 took 40 minutes on an animation that would have taken him a week (4l, small) — [@mhdy3d](https://x.com/mhdy3d/status/2111492551781826753)
- Alok rebuilt a reference motion piece for his brand in 2 to 3 hours and shows the two versions stacked (99l; also sells a membership and client work) — [@Alok619308](https://x.com/Alok619308/status/2105123717961417109)
- Smaller or niche work: athrix_codes, Gemini 4 Argon with HyperFrames (158l) — [link](https://x.com/athrix_codes/status/2110210457642668158); alexthesame, stop-motion look from WebGL shaders written with Claude (1l) — [link](https://x.com/alexthesame/status/2117789467566325898); cahouser claims a zero-iteration one-shot edit (14l) — [link](https://x.com/cahouser/status/2115862377279144408)

**Curation and listicles (highest bookmarks, little original work)**
- e1genqq, two versions of a 20-repo "motion studio" list (6,433l, 12,620b, 412K v; 5,124l, 9,676b, 296K v) — [Oct 30](https://x.com/e1genqq/status/2116270712390316375); [Oct 25](https://x.com/e1genqq/status/2114445900131013003)
- flxrnc, 14 repos (1,583l, 3,331b, 129K v) — [link](https://x.com/flxrnc/status/2117318336837017846)
- theozguratillay, 8 repos (1,702l, 3,645b, 133K v) — [link](https://x.com/theozguratillay/status/2117165062125215871)
- Ben_escrito, a single repo of 475 demos with prompts (2,833l, 3,578b, 180K v) — [link](https://x.com/Ben_escrito/status/2112559004941472230)
- Asteri_eth, Mnilax, skunzu and socialwithaayan publish further lists — [Asteri 20 repos](https://x.com/Asteri_eth/status/2112956876425941245); [Mnilax 15](https://x.com/Mnilax/status/2109314840057565345); [skunzu](https://x.com/skunzu/status/2110097012339200134); [socialwithaayan 10](https://x.com/socialwithaayan/status/2116567606882967790)

**Marketing and engagement-bait flags**
- Near-duplicate posts suggest templated farming: [flxrnc](https://x.com/flxrnc/status/2117318336837017846) vs [0xnicc0](https://x.com/0xnicc0/status/2117592218663784631); [e1genqq](https://x.com/e1genqq/status/2116270712390316375) vs [rachiitgr](https://x.com/rachiitgr/status/2116982774846419287); [skunzu](https://x.com/skunzu/status/2110097012339200134) vs [damkina7](https://x.com/damkina7/status/2109275362660130919); [hurricodes](https://x.com/hurricodes/status/2116523409165205964) vs [0xneroun](https://x.com/0xneroun/status/2117607663618166848), both offering a PDF and a guide.
- Comment-to-get or DM funnels: [cy_burns "RAY"](https://x.com/cy_burns/status/2117633106366632007), [sohmehta "ANIMATE"](https://x.com/sohmehta/status/2116822317275951213), [Aygramm_ "motion"](https://x.com/Aygramm_/status/2115571334214299832).
- Unverified headline claims: 18.2M views in about 7 days at $1.48 API cost — [@kirillk_web3](https://x.com/kirillk_web3/status/2115748398011724101); "Netflix engineers" behind a repo list (post would not load fully) — [@laobaishare](https://x.com/laobaishare/status/2108533494725103926); "ex-Figma Design Lead" as source of a list — [@Mnilax](https://x.com/Mnilax/status/2109314840057565345).
- Self-promotion in workflow posts: beamnxw posts similar "killed motion designers" threads leading to his article on selling launch videos — [Oct 12](https://x.com/beamnxw/status/2109722135291744578); [Oct 13](https://x.com/beamnxw/status/2110039251681218763). A reply in his thread calls the "AI employee" framing cope because you still must know which control matters — [@SreeramG](https://x.com/SreeramG/status/2112486636487602511).
- Numbers disagree between lists: the demo archive is 475 vs 418 videos ([Ben_escrito](https://x.com/Ben_escrito/status/2112559004941472230) vs [bookiroad1](https://x.com/bookiroad1/status/2115558223314886893)); lemo-opuscar is 66 vs 59 styles ([theozguratillay](https://x.com/theozguratillay/status/2117165062125215871) vs [socialwithaayan](https://x.com/socialwithaayan/status/2116567606882967790)). These may be different dates or different repos.

### Inferences
- Bookmark-to-like ratios above 1 on lists suggest people are collecting rather than using. I found almost no posts reporting real results from these repos.
- Many replies on big threads read as generic or LLM-written, so reply sentiment is weak evidence even when it loads.

### Gaps
- No view of actual quality: no video was watched.
- Could not rank creators by quality, only by reach. No reliable list of "the best work" surfaced beyond the archives.

## What is each one's stack?

### Takeaway
Two pipelines dominate: deterministic HTML/canvas with `seek(t)`, Playwright and FFmpeg, or Remotion/React (often with GSAP or Three.js). HyperFrames is the rising third. A vendor's own test says the framework barely changes the result.

### Cited Findings
- One analysis of the wave names two main routes: (1) HTML/JS with a pure `seek(t)`, Playwright frame capture and FFmpeg; (2) React, Remotion, Three.js/R3F, FFmpeg. The author prefers the first for most 2D work and uses Three.js only when a shot needs it (33l, but the most complete write-up I found) — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- A pipeline post describes the same first route: index.html with spring-physics canvas loops, Playwright rendering via `window.seek(t)`, FFmpeg blending 4 subframes, code-synthesized audio, librosa, CLAUDE.md house rules, and contact-sheet critiques. It claims viral clips sit on a 9,500-character brief and 12 hours of unattended rendering. It has a guide funnel and a "never pay a motion designer" tone, so discount the framing — [@ridark_eth](https://x.com/ridark_eth/status/2115519532521472023)
- finnardley's stack: Python, Playwright, FFmpeg, faster-whisper, OpenCV, Pillow, librosa, an image model for plates and characters, canvas with `seek(t)` — [link](https://x.com/finnardley/status/2117390487804068334)
- Remotion stack: Remotion, official skills, GSAP on Remotion's frame clock — [@beamnxw](https://x.com/beamnxw/status/2112180280110776797); francescoinweb3 uses Remotion plus a motion-design skill — [link](https://x.com/francescoinweb3/status/2111393917899808880)
- HyperFrames via Claude Code plugin: prompt or visual reference, composition, preview and tweak, render, stitch clips. The author says he uses it for startup demos and explainers (growth lead, comment funnel) — [@sohmehta](https://x.com/sohmehta/status/2116822317275951213)
- Blender/2.5D: Claude Code, Blender MCP, mpfb2 rig, FreeMoCap, Kokoro voice, WhisperX captions, AudioCraft music, Remotion overlays, FFmpeg — [@Y0urDumble](https://x.com/Y0urDumble/status/2117030430507401326). beamnxw also promotes Opus, Blender and Remotion for character films — [link](https://x.com/beamnxw/status/2113275303808160226)
- After Effects via MCP: Claude Code operates inside AE, takes natural-language effect instructions, previews and tweaks; the spike came in April from a clip credited to @suza_vfx. I read only the reposts, which are hype — [@ClaudeCode_love](https://x.com/ClaudeCode_love/status/2047148537151197600); [@Oluwaphilemon1](https://x.com/Oluwaphilemon1/status/2049738574199722296). Y0urDumble's newer post says Opus replaced Adobe outright, which is a claim — [link](https://x.com/Y0urDumble/status/2117739253748937033)
- Premiere: a Thai post says Claude adds motion in Premiere after the team cuts (93l) — [@peesamac](https://x.com/peesamac/status/2116334978225373304)
- Layered 3D timeline products that agents drive: Raylight — [@raylightapp](https://x.com/raylightapp/status/2117633747973558636); Motion (motion.so) — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- Vendor test (Motion, Nov 3): same model, brief and footage across Remotion, HyperFrames, Python, C++, Motion's format, Forth and Uiua, 48 videos. It reports viewers saw the five normal tools as the same video, blind AI scores clustered at about 70 to 75 (raw clip 28), normal tools within about $1, and Forth over 3x the cost. Motion's format came out 26 cents cheapest, and the piece concludes you should buy on what happens after render. Vendor-run, self-reported, sample details thin — [@motion_so](https://x.com/motion_so/status/2117733412362686521); [@_adishj](https://x.com/_adishj/status/2117862260827979865)

### Inferences
- If Motion's result holds, switching framework is not a route to better films. Vendor bias cuts the other way only partly: "tool doesn't matter" serves their export pitch. Treat it as one data point worth replicating, not as settled.
- The engine in this repo is already on the same route as the `seek(t)` camp, so stack choice is not its gap.

### Gaps
- Claude Motion's internals and output format: I saw only the launch line and third-party mentions.
- No first-hand AE MCP user report on limits. Three.js and kinetic-typography-specific searches failed to return results.

## What prompts, skills, CLAUDE.md files and repos do they share?

### Takeaway
Hundreds of repos are being circulated. Most useful for a code film engine are the ones packaging taste rules, self-checks, or a beat/voice clock. I have only posters' one-line descriptions.

### Cited Findings
All descriptions below are from posters; not verified. Repo links are rebuilt from X's shortened display text and the names posters gave, so a few may be incomplete; check before use. Sources: [Asteri_eth](https://x.com/Asteri_eth/status/2112956876425941245), [Mnilax](https://x.com/Mnilax/status/2109314840057565345), [socialwithaayan](https://x.com/socialwithaayan/status/2116567606882967790), [mr_kozh](https://x.com/mr_kozh/status/2115849392037220619), [theozguratillay](https://x.com/theozguratillay/status/2117165062125215871), [flxrnc](https://x.com/flxrnc/status/2117318336837017846).

**Same architecture as this engine**
- [Lob0Garou/opus-visual-motion-engine](https://github.com/Lob0Garou/opus-visual-motion-engine): deterministic seek(t), automated render QA, frame-exact MP4
- [howseen-ai/claude-motion-design](https://github.com/howseen-ai/claude-motion-design): pure-code video with HTML, Playwright, ffmpeg; every cut on the beat; demo took 5 iterations
- [siyuanfeng636-cpu/agentic-motion-graphics](https://github.com/siyuanfeng636-cpu/agentic-motion-graphics): voiceover runs the clock, Whisper timestamps drive every cut
- [Sunwood-ai-labs/hyperframes-motion-reel-skill](https://github.com/Sunwood-ai-labs/hyperframes-motion-reel-skill): one-line theme to beat-synced reel, 120 BPM, 60 FPS

**Taste and critique**
- [LottieFiles/motion-design-skill](https://github.com/LottieFiles/motion-design-skill): timing, easing, choreography, Disney's 12 principles for agents
- [dylantarre/animation-principles](https://github.com/dylantarre/animation-principles): 12 principles split into 144 skills
- [iart-ai/motion-design-skills](https://github.com/iart-ai/motion-design-skills), [iart-ai/kinetic-typography-skills](https://github.com/iart-ai/kinetic-typography-skills), [iart-ai/tiktok-video-skills](https://github.com/iart-ai/tiktok-video-skills) (first seconds and short-form pacing)
- [whaleyxbt/claude-motion](https://github.com/whaleyxbt/claude-motion): taste, checks its own frames, sound engine
- [haidrrrry/claude-remotion-skill](https://github.com/haidrrrry/claude-remotion-skill): easing, grading, captions, render checks
- [echris6/motion-video-kit](https://github.com/echris6/motion-video-kit): rules from 28 launch films, critic loop
- [Tejashmakwana/motionmaxxing](https://github.com/Tejashmakwana/motionmaxxing): aims to make AI-looking video read as designed
- [uxKero/opuscut](https://x.com/uxKero/status/2104014735200932333): infers style and pace from your repo, images or a liked video, and uses your real app rather than redrawing it
- A "637 techniques" field guide with cards of timing, easing, parameter ranges and good/bad examples, 128 with reference clips. The post did not show the repo name in the text I got — [@Asteri_eth](https://x.com/Asteri_eth/status/2110681762497974554)

**Voice, explainers, editing**
- [Vincentwei1021/video-talkcraft](https://github.com/Vincentwei1021/video-talkcraft): word-by-word synced voiceover explainers, 109 motion recipe cards
- [Vincentwei1021/anything2explainer](https://github.com/Vincentwei1021/anything2explainer): topic to narrated explainer with subtitles and chapter bar
- [nateherkai/hyperframes-student-kit](https://github.com/nateherkai/hyperframes-student-kit): cuts dead air and mistakes from your footage, then adds graphics
- [Barty-Bart/motion-graphics](https://github.com/Barty-Bart/motion-graphics): B-roll timed to speech, subject cut-out
- [openfilm/openfilm](https://github.com/openfilm/openfilm): edit any shot in a local browser editor
- [alchaincyf/huashu-motion](https://github.com/alchaincyf/huashu-motion): writes its own music, point at a frame to change it
- [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill): 42 FFmpeg tools for agents
- [sub-level/marketing-videos](https://github.com/sub-level/marketing-videos): study a reference film frame by frame

**Prompt and example archives to mine**
- [yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos), [athemeroy/awesome-claude-5-5-videos](https://github.com/athemeroy/awesome-claude-5-5-videos), [joeseesun/opus-video-prompts](https://github.com/joeseesun/opus-video-prompts) (54 examples), [Vincentwei1021/mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15) (15 styles with source), [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (film styles), [cth9191/animate](https://github.com/cth9191/animate) (7 styles, storyboard first)
- Music-video source to compare two treatments of one song: [mexicat/pdoom-video](https://github.com/mexicat/pdoom-video), [JohnHeibel/PDoomVideo](https://github.com/JohnHeibel/PDoomVideo). Character base with 31 expressions: [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase)
- Prompt Motion, a gallery of 200+ pieces with the prompt or skill beside each — [@suraj_sharma14](https://x.com/suraj_sharma14/status/2117700843206246778); [@adamuchigabriel](https://x.com/adamuchigabriel/status/2114824863932108972)
- Self-check tooling mentioned for render review: [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) — [@flxrnc](https://x.com/flxrnc/status/2117318336837017846)

### Inferences
- Worth reading first for this engine: `opus-visual-motion-engine`, `agentic-motion-graphics`, `motion-video-kit`, `video-talkcraft`, and finnardley's prompt. Their claims overlap most with open problems here.

### Gaps
- No public CLAUDE.md file was opened. Only ridark_eth summarises one: ban CSS fades, require seeded math, force a visual change every 2 to 4 seconds — [link](https://x.com/ridark_eth/status/2115519532521472023)
- francescoinweb3's and beamnxw's linked Articles could not be reached (no URL in the DOM), so their full prompts are unread.

## What makes output look good rather than generic, and what do critics say?

### Takeaway
The repeated answer is direction and harness, not prompt magic: a concrete spec, a ban list, a reference, and self-checks. The most concrete criticism is that Claude has a recognisable house look. Critique from working motion designers was hard to find with my access.

### Cited Findings
- Better creators supply a spec: palette, fonts, tracking, BPM, scene timestamps, spring physics, blur rules, what happens per beat, and banned elements. Execution has become cheap, so taste matters more — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- Claude's clichés per the same post: black background, orange-red circle, four corner brackets, "60 FPS", "128 BPM", giant kinetic text, particles, spirals, and a closing brag about code. Suggested bans include particle explosions, purple-blue gradients, glassmorphism, HUDs, brains and robots, glows, and self-congratulation — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- Another complaint: everyone's promo looks the same, with the same fade in, corner timer and a cut every 2 seconds — [@uxKero](https://x.com/uxKero/status/2104014735200932333)
- Harness test: Motion reports its harness beat raw Claude every time in blind, sound-off picks, and that raw Claude is 68% frozen with a 4.6s longest freeze vs 32% and 1.2s with the harness. Vendor numbers — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- The two moves Motion says read as cheap: the camera yo-yo (push in, straight back out) and landing where the camera already was — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- Skipping to "make a video" is the cause of sameness; the difference lies in the reference step and the render-check step — [@francescoinweb3](https://x.com/francescoinweb3/status/2111190424647782538)
- Retention, not motion, is the hard part: follow a character, let the camera move attention before a change, interrupt with huge words at the right moment — [@mr_kozh](https://x.com/mr_kozh/status/2115849392037220619)
- Reference matters: results fall short when people try it themselves because of the starting point, not the prompt — [@kaido_xr](https://x.com/kaido_xr/status/2117678317104992538)
- Small user reports: scenarios feel weak after two days with HyperFrames and Opus — [@coolgadgetru](https://x.com/coolgadgetru/status/2116426407232598262). Hard to get into shape quickly, though results improve with time — [@Saltan_PK](https://x.com/Saltan_PK/status/2092343739389718659). AI motion feels rushed because nothing pauses — [@heyprlshell](https://x.com/heyprlshell/status/2116425583911698616). Squash and overshoot stopped a launch video reading as a slideshow — [@ayushhjo](https://x.com/ayushhjo/status/2112968988758327803). One user posted a clip they say Claude Motion can't match — [@PancaSeptiana](https://x.com/PancaSeptiana/status/2108497825659306284)
- A tension: the Motion guide pushes tight dead-time limits, while reply-level reports ask for more holds and reading time — [@dovrikson](https://x.com/dovrikson/status/2112188899770671604); [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- One-prompt demos still spread, and a minimal recipe asks only for a render plus a 5-frame check — [@X1Kafadzhy](https://x.com/X1Kafadzhy/status/2116662313600098331)

### Inferences
- Eapyk's cliché list deserves a direct check against this engine's "viewfinder layer" allowance (brackets, timecode, bar counter). Those are now named as Claude tells on X, so that option now carries a cost.
- "One prompt" is mostly marketing for the best work, but the Sept showreel wave shows a bare prompt does produce something shareable. Its novelty is what wore off.

### Gaps
- **I found little direct criticism from working motion designers.** That reflects my access (replies barely loaded, searches errored) and is not evidence that the criticism does not exist. Another pass with the pane visible should read replies under the @claudeai and @ajith_io posts.

## How do people solve audio sync, voiceover, pacing, editing one thing, review loops and render speed?

### Takeaway
Sync: one clock drives picture and sound, set by BPM or voice word timestamps. Editing: named values in a config, or a layered timeline product. Review: stills and contact sheets before full renders. Render speed has claims but no measurements.

### Cited Findings
**Audio and voiceover**
- Shared timeline: pick BPM, build on it (120 BPM is 500ms per beat) and use the same timeline data for visuals and SFX — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- Voice recipe (finnardley): choose a voice by measuring pitch (pyin) and MFCC timbre against a target narrator clip; generate one take; shorten pauses over 0.24s to 0.16s; time-stretch to target length; get word timestamps from faster-whisper; start every cut, sign and gesture on a real word. Music sits 10 to 11 dB under the voice; SFX are placed by their peaks; mix to −14 LUFS — [link](https://x.com/finnardley/status/2117390487804068334)
- A gotcha from that post: look up repeated words by occurrence number, or cuts land on the wrong line — [link](https://x.com/finnardley/status/2117390487804068334)
- Voice as clock: [agentic-motion-graphics](https://x.com/Asteri_eth/status/2112956876425941245); WhisperX for capcut-style captions — [@Y0urDumble](https://x.com/Y0urDumble/status/2117030430507401326). Tools named: Chatterbox, Kokoro, ElevenLabs, Tone.js, faster-whisper — [@e1genqq](https://x.com/e1genqq/status/2114445900131013003)
- Fully synthesized sound in code is a selling point of the showreel wave — [@user64bit](https://x.com/user64bit/status/2105348672179568854); [@ayyazdev](https://x.com/ayyazdev/status/2114101035367055785)

**Pacing**
- finnardley: new scene every 2 to 4s, hard cut on each idea change, camera always drifts 2 to 4%, nothing still over 1s — [link](https://x.com/finnardley/status/2117390487804068334)
- Motion: brief what moves in every 0.6s window; bar of 10% dead time and no unplanned still over 0.6s for full motion builds — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- Frame-numbered briefing: assign frames to the reveal, entrance, reading hold and cursor action — [@beamnxw article teaser](https://x.com/beamnxw/status/2110039251681218763)

**Editing one thing**
- Six named controls in one config (spacing, typography, motion blur, easing, follow-through, anticipation), so notes become "add 4 frames of anticipation". Loop: build, render, scrub, tune — [@beamnxw](https://x.com/beamnxw/status/2112180280110776797)
- Replies add: put a client's easing and type scale in the config — [@MilesKetcham](https://x.com/MilesKetcham/status/2112295138991235509); save the approved render with its config for rollback — [@MatiasMatthews](https://x.com/MatiasMatthews/status/2112193862597025946); ask whether easing is global or per element, because that is where one tune breaks three things — [@vexley_x](https://x.com/vexley_x/status/2112186305593442547); what happens when a client doubles a headline's length — [@vvliang6537](https://x.com/vvliang6537/status/2112521166346936651)
- Separate timing file: a "title is a beat late" note changes one line in timing.ts — [@francescoinweb3](https://x.com/francescoinweb3/status/2111393917899808880)
- Raylight's pitch is the opposite of code: re-prompt and re-render is the pain, so output lands as layers and animation blocks you can drag or re-prompt on the same timeline. Open question from a user: does a manual drag survive the next agent edit? Unanswered in what I could see — [@cy_burns](https://x.com/cy_burns/status/2117633106366632007); [@OmkarRay9](https://x.com/OmkarRay9/status/2117678349854412842)
- Motion's format exports to AE, Premiere, DaVinci, Remotion and HyperFrames (claim) — [@motion_so](https://x.com/motion_so/status/2117733412362686521)

**Review loops**
- Render a still per major beat and view them as one contact sheet before committing — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- Up to 30 proof frames on one sheet (camera peaks, both sides of each cut, hero, ending), motion strips across distrusted cuts, and a measured freeze report — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- Two 16-frame contact sheets checked for empty boards, overflowing text, covered faces, black edges; scan the render for one-frame jumps and confirm each is a planned cut — [@finnardley](https://x.com/finnardley/status/2117390487804068334)
- A speed-check script that measures how fast each object moves, because a move can look right paused yet feel jerky. Small reply but a concrete tool — [@Pep_Secanell](https://x.com/Pep_Secanell/status/2112365869451837856)
- Six small jobs with one file each: spec.md, data.json, story.md, Scene.tsx, timing.ts, final.mp4, with the final step waiting on human approval. A number check caught a chart value (15 corrected to 9) per the author's own video narrative — [@francescoinweb3](https://x.com/francescoinweb3/status/2111393917899808880); [link](https://x.com/francescoinweb3/status/2113585622317244526)
- Agent sees its own render through Chrome DevTools MCP before export — [@flxrnc](https://x.com/flxrnc/status/2117318336837017846)

**Render speed**
- Claim of 12 hours of unattended rendering behind a 15-second clip — [@ridark_eth](https://x.com/ridark_eth/status/2115519532521472023)
- Pure time functions make parallel rendering possible (stated as theory) — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- Tool drift warning: a render CLI upgrade renamed a flag, a wrapper ignored it silently and kept rendering with defaults, and the author reports losing work (the text I captured was cut off there) — [@baboonAI4S](https://x.com/baboonAI4S/status/2113423865695383632)

### Inferences
- Beamnxw's six controls and the replies on them are the clearest copyable idea for "edit one thing". The headline-length question shows its limit: values alone do not make layout adaptive.
- Code engines and layered editors are competing answers to the same complaint. Raylight launching on this complaint suggests it is widely felt, though it is also their sales pitch.

### Gaps
- No measured render times or parallel-speed figures from anyone. This repo's own measurements may exceed anything public on X.
- No audio-sync failure reports with numbers (drift, latency). Nothing comparable to this engine's onset-detection notes surfaced.

## Concrete techniques worth copying into a code-driven film engine

### Takeaway
Most of this overlaps what the engine already does. The genuinely new candidates are a camera lint, a stricter dead-time metric, a named-controls file, a speed check, data provenance, per-shot tool routing, and a voice-as-clock pipeline.

### Cited Findings
Each item is a poster's practice or claim, not verified by me.
- **Camera lint at plan time.** Flag push-in followed by immediate pull-out, and returning to a prior framing. Catching it in the plan costs nothing, after a render it costs a render — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- **Dead-time score plus longest freeze** as two numbers, with bar 10% and 0.6s for full builds — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- **Motion density in the brief:** state what moves in each 0.6s window before code — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- **Velocity check** per object across time — [@Pep_Secanell](https://x.com/Pep_Secanell/status/2112365869451837856)
- **Named motion controls** in a single config, including anticipation and follow-through frames and a title hold — [@beamnxw](https://x.com/beamnxw/status/2112180280110776797); [@dovrikson](https://x.com/dovrikson/status/2112188899770671604). Store the approved config with its render — [@MatiasMatthews](https://x.com/MatiasMatthews/status/2112193862597025946)
- **Stage files with one owner each:** reference spec, sourced data, story, scene, timing — [@francescoinweb3](https://x.com/francescoinweb3/status/2111393917899808880)
- **Sourced data file** so every on-screen figure has a source beside it — [@francescoinweb3](https://x.com/francescoinweb3/status/2111190424647782538)
- **Per-shot medium:** editable graphics and type in code; tiny exact text as a fixed layer; realistic footage from a video model — [@motion_so](https://x.com/motion_so/status/2117733412362686521)
- **Per-glyph animation** on y, opacity, blur, scale, rotation, delay, staggered by a sixteenth note — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- **Different springs for leading and trailing edges** of sliders and tab indicators — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- **One object changing identity** through button, loader, check, island, player and more, with no cuts — [@eapyk](https://x.com/eapyk/status/2103830480370192784)
- **Mixed image plus code** from finnardley: empty background plates at 4K with blank signs written on in code, measured to the plate's own rectangle; characters on chroma green with border-connected keying; heads and hands split with inpainted holes — [link](https://x.com/finnardley/status/2117390487804068334)
- **Procedural character numbers** from the same post: two-bone IK arms; blink 0.14s every 2.7 to 4.2s; nod ±0.035 rad; thigh swing ±0.42 rad; body travel 1.5 leg lengths per cycle so feet do not slide. Type-on: letters arrive 1.45x and 0.7em right, settle in 0.18s, at 26 to 34 letters per second. 60 fps with 6 subframes over half a frame, CRF 16 — [link](https://x.com/finnardley/status/2117390487804068334)
- **Text lives on world objects** (signs, boards, screens) rather than on floating UI cards — [link](https://x.com/finnardley/status/2117390487804068334)
- **Reference-to-spec step:** have the agent write why a liked clip works (pacing, first motion, cut rhythm) — [@francescoinweb3](https://x.com/francescoinweb3/status/2111393917899808880). Comparing an original above its rebuild is a useful test format — [@Alok619308](https://x.com/Alok619308/status/2105123717961417109)
- **Mocap and 3D checks:** align rest poses before retargeting; parent props to finger bones; render close-ups of hands and feet first — [@Y0urDumble](https://x.com/Y0urDumble/status/2117030430507401326)
- **Tool flag guard:** fail loudly on unknown render flags rather than falling back to defaults — [@baboonAI4S](https://x.com/baboonAI4S/status/2113423865695383632)

### Inferences
Compared with `AGENTS.md` in this repo (my reading, not tested):
- **Already covered:** `seek(t)`, seeded noise, subframe blur, beat grid first, contact sheets and strips, one-frame pop scan, −14 LUFS, ban lists, reference notes, frame checks.
- **Stricter elsewhere:** Motion's 10% and 0.6s bar is much tighter than the engine's limits (planned holds, quiet stretches over 3s). Its measure is undefined and may not be comparable, and replies warn about rushed films. Report dead % and longest freeze first, before changing any gate.
- **Not obviously covered:** camera lint, per-object velocity report, voice-first clock with occurrence-safe word lookup, sourced data file.
- **Worth re-examining:** the viewfinder option, since corner brackets and BPM/FPS labels are publicly listed as Claude tells.

### Gaps
- None of these were tested here, and I cannot confirm any improves a film.

## What is new in the last 3 months?

### Takeaway
August to November moved from "Claude can animate" to a product and skills market. In the last few weeks the argument has shifted again, from which framework to harness quality and post-render editability.

### Cited Findings
- Aug 25: Claude Code plus Remotion demo goes wide — [@timkochjar](https://x.com/timkochjar/status/2092278549679886507)
- Sep 6 and Sep 25: Raylight Capture (app capture into editable layers), then Design Mode — [Capture](https://x.com/cy_burns/status/2096716016835342588); [Design Mode](https://x.com/cy_burns/status/2103544473682911246)
- Sep 25 to 30: Opus 5.5 showreel prompt wave and the first backlash on sameness — [@ajith_io](https://x.com/ajith_io/status/2103449416325890146); [@eapyk](https://x.com/eapyk/status/2103830480370192784); [@uxKero](https://x.com/uxKero/status/2104014735200932333)
- Oct 8: Claude Motion and Higgsfield Katana — [@claudeai](https://x.com/claudeai/status/2108271552991252810); [@higgsfield](https://x.com/higgsfield/status/2108294775644585998)
- Oct 11 to Nov 3: repo-list flood — [@Mnilax](https://x.com/Mnilax/status/2109314840057565345); [@flxrnc](https://x.com/flxrnc/status/2117318336837017846)
- Oct 13 to 16: HyperFrames gains attention and an open alternative to Claude Motion appears — [@midudev](https://x.com/midudev/status/2110008983180198035); [@OpenDesignHQ](https://x.com/OpenDesignHQ/status/2111023212129829086)
- Oct 28: Katana cloned as a skill — [@emmanuel_2m](https://x.com/emmanuel_2m/status/2115446592236823031)
- Nov 1 to 3: Blender and character pipelines, long structured prompts — [@Y0urDumble](https://x.com/Y0urDumble/status/2117030430507401326); [@finnardley](https://x.com/finnardley/status/2117390487804068334)
- Nov 3: Raylight for agents and Motion's 48-video test — [@raylightapp](https://x.com/raylightapp/status/2117633747973558636); [@motion_so](https://x.com/motion_so/status/2117733412362686521)

### Inferences
- Expect more "editable output" launches and more long prompts given away for free, since one-shot novelty has faded.
- The next useful question is not framework choice but which checks actually change viewer preference. Motion's sound-off blind pick is a method this repo could copy cheaply.

### Gaps
- Opus 5.5's release date and any model-specific motion capabilities were not established from X posts.
- Whether Claude Motion has reduced interest in Claude Code pipelines: no evidence either way.
