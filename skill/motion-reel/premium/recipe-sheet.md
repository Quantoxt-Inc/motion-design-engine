# Recipe sheet (premium)

Seven moves that already worked in shipped films, as pure functions of `t` in
`$MOTION_ENGINE/lib/recipes.js`. They are starting points, never finished scenes:
change the words, sizes, timing and colours, name which you adapted in the shotlist,
and never build two films from the same recipes at the same settings.

Call signature convention: `g` canvas context (design units, camera already set),
`L` the layout object, `F` the frame extents, `t` local scene time (0 = scene starts).

## 1. maskedLine — the line that rises (portfolio's mtext)

One line rises through its own mask and sinks back into it. Never a fade.
Set `g.font` + `g.fillStyle` first. `rise`/`sink` are spring progress you drive so the
exit lands on the beat grid (`spring(t - EXIT, 220, 30)`).
Anchors itself while at rest, so `check.mjs` sees it.

## 2. typeOn — typing with a caret (Chris Dev, portfolio)

One glyph per `per` seconds — use your 32nd note. The caret stops at the end.
Returns the time typing ends, so the next beat can land on it. The anchor is the whole
line from the first glyph: the room it will take, so a collision shows before it happens.

## 3. floodWord — the object that becomes the background (portfolio's WEB., Unburn's flood)

The object the eye is on grows past every edge and becomes the background; then one word
fills the frame width (`fitText`), with a tiny companion line under it. Draw the old
scene first. Returns `{ covered }`: once true, stop drawing the old scene.
Big needs small: the sub-line is what makes the giant word read as confident, not loud.

## 4. typeWall — the word as architecture (portfolio's swing)

The word multiplied into a wall that bleeds off every edge, rows stepping in opposite
directions (`steps: [time, …]` — speed them up for the loudest bar). Sized from the
frame, never from a box. Best loud-bar material in the set: one word, full screen, moving.

## 5. riffle — cards that turn, never fly (portfolio's project stack)

Cards turn over in place on their middle line, one per beat. Only one face is ever drawn
(one owner per moment) — translate to the card's position, pass `drawFace(k)`, and it
returns the face showing. For feature lists where each card gets one beat.

## 6. statFill — the number that earns the frame (portfolio's "4 YEARS")

A small number rolls up to its value on a ramp that lands exactly on the beat, then scales
until it fills the frame, unit beside it, tiny line under it. Everything else should
already be gone when it starts growing. For the one proof number: roll first, grow after.

## 7. shrinkInto — leave by collapsing (Chris Dev, portfolio's "shrink before the burst")

The whole scene collapses into the motif's rect instead of leaving the frame. Drive `p`
with a spring; `to: { x, y, s }` is where it ends and how big. The exit that keeps the
motif carrying the film across the cut.

## How to adapt (the rule that keeps these from becoming a template)

1. Pick ONE recipe per loud moment, never two in a row.
2. Change at least three of: word, size, spring stiffness, colour, timing.
3. Write the adaptation in the shotlist (`floodWord, stiffer spring, accent flood`).
4. If the film still looks like the film the recipe came from, change the recipe, not the settings.
