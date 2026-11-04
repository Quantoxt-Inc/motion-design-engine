# Motion studio: design

**The edit suite.** A neutral grey with no tint, as in a grading room, so the films are the only colour on screen. Mode: Operate.

- **Surfaces:** `--table` #232323 ground, `--sheet` #2B2B2B panel, `--raised` #353535 active, `--well` #1B1B1B behind media and inputs. Separate by a tone step or a 1px rule, never a shadow.
- **Themes:** dark and light, plus match-this-computer, from the three icons at the foot of the rail (`studio.theme` in localStorage). Both are neutral. All colours are tokens at the top of `studio/index.html`; the terminal, player and viewer stay dark. Dark values are listed here.
- **Ink:** `--ink` #F0F0F0, `--soft` #A8A8A8. Primary action: light fill, dark text, one per view.
- **Colour is status, like a tally light:** `--live` running, `--ask` needs you, `--danger` failed. Nothing decorative is coloured.
- **Type:** Bricolage Grotesque only, bundled. 15px base, h1 28px, tabular figures for counts. System mono for paths and commands only.
- **Signature:** the gate track. A job's progress as timeline segments with a playhead on the current gate (`gateTrack` in `studio/app.mjs`).
- **Radii:** controls 6px, panels 8px, media 4–6px.
- **Motion:** feedback only. Page changes hold the old page until the new one is ready, then a 200ms cross-fade; the rail never moves. Pictures fade in to reserved space. Covers play while hovered. All of it stops under reduced motion.
- **Heavy media:** grids use `?thumb=1` copies, never the 2× finals.
