# Contributing

Thanks for helping. Bug reports, ideas, docs and code are all welcome.

## Report a bug or suggest something

[Open an issue](https://github.com/Quantoxt-Inc/motion-design-engine/issues/new/choose). For a security problem, follow
[SECURITY.md](SECURITY.md) instead, so it isn't public before it's fixed.

For anything bigger than a small fix, open an issue before you write code. It saves you building something we can't take.

## Set up

Follow **Requirements** and **Setup** in the [README](README.md), then:

```sh
npm test          # everything should pass
npm run studio    # the web UI
```

`docs/factory-map.md` shows where everything lives. Read `PRODUCT.md` and `DESIGN.md` before changing the studio's UI.

## Send a change

1. Fork the repo and make a branch from `master`.
2. Keep it to one change. Match the code around it.
3. Add a test for a bug fix or new logic. Tests sit next to the code as `*.test.mjs` and use Node's built-in runner.
4. Run `npm test`.
5. Open a pull request and fill in the template. For anything you can see, add a picture or a short clip.
6. GitHub then runs the tests, a short render and a package security check on it. If one fails, open its log, fix it and push again.
   A person still reviews every pull request before it's merged.

## Rules that matter here

- **Every frame is a pure function of time.** `window.seek(t)` paints frame `t`. No `Math.random`, no timers, no CSS
  transitions, nothing carried over between frames. Parallel rendering breaks without this.
- **Changed a renderer?** Prove the serial and parallel output still match, with the check in `docs/parallel-render.md`.
- **Fixed an engine bug?** Add it to `docs/bug-docs.md`: symptom, cause, fix, how you checked it.
- **Something users will notice?** Add a line to `docs/changelog.md`. New or moved files also go in `docs/factory-map.md`.
- **No new dependencies** without agreeing on it in an issue first.
- **Leave `docs/LESSONS.md` alone.** It's written by hand by the maintainers.
- `AGENTS.md` tells agents making a film never to touch the engine. That's for film runs. Engine changes come through pull requests.

## What must never be in a pull request

- Client or private material: films, briefs, logos, footage. `.gitignore` keeps the usual folders out, so don't force-add them.
- Keys, tokens or `.env` files.
- Fonts, music, images or code you don't have the right to share. If you add someone else's work, say where it's from and
  include its licence, and list it in `THIRD-PARTY.md`.

## Using AI tools

Fine, this project is built with them. You are still the author: read every line, run it, and be able to explain it.

## Your contribution's licence

This project is [Apache 2.0](LICENSE). Anything you contribute is released under that same licence. Only send work you have the right to share.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
