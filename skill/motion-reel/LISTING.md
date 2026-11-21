# Agensi listing draft (fill into the Creator Dashboard — this file never ships in the zip)

## Listings (two: free for discovery, paid for revenue)

| # | Name | Price | Contents |
|---|---|---|---|
| 1 | `motion-reel` (free) | Free | `motion-reel.zip`: SKILL.md + engine.lock + scripts/ensure-engine.sh |
| 2 | `motion-reel-pro` | $29 one-time (suggestion; check comparable listings at submit time) | `motion-reel-pro.zip`: free + `premium/` (brand presets, recipe sheets, brief templates) |

Free first: builds downloads/reputation and drives traffic to the paid listing (Agensi's own
advice). Paid ships later, once `premium/` exists and at least one film was made with the
Agensi-delivered skill end to end.

## Suggested copy (adapt to the dashboard fields)

- **Short:** Launch videos rendered from code. Direct your agent from brief to finished
  film: shotlist, beat-locked animation, machine-checked renders, mixed sound, every aspect ratio.
- **Long:** … [2–3 sentences on pipeline: scaffold → inputs → style guide → beat grid →
  shotlist approval → animatic → 4-round critique → gated render → finalize −14 LUFS] …
  Requires: Node 20+, ffmpeg, ~170 MB Chromium (installed automatically), 20–45 min
  render per film-minute per format. Films are HTML canvas + synthesized music/SFX —
  no stock footage, no AI video models.
- **Category:** video / marketing (pick whatever is closest at submit time).

## Reviewer notes (paste into submission — declare the installer behavior upfront)

- On first use the skill clones a public GitHub repo at the pinned tag in `engine.lock`
  (or its release tarball), runs `npm ci --omit=optional` and `npx playwright install
  chromium` if missing, then renders locally. Network endpoints: github.com, npm
  registry, playwright CDN. No credentials, no exfiltration, no sudo, no files written
  outside `~/.motion-engine/<tag>/` and the user's own film folder.
- If review flags the installer model, the question back: is a clone-and-render skill
  acceptable as a Skill, or should this be listed differently?

## Payout (Nigeria — no Stripe)

- Agensi: choose **Zoneless (USDC)** payout at onboarding, not Stripe. Confirm wallet + the
  $3.50 minimum / ~14-day timing in the dashboard before listing paid.

## Gumroad (second store — same pro zip)

- **Product:** digital download, upload `dist/motion-reel-pro.zip`. One product, one file;
  re-upload the rebuilt zip per release and Gumroad emails existing buyers the new version.
- **Price:** $29 one-time (check comparables at publish). Fee math on $29 direct:
  10% + $0.50 + card processing 2.9% + $0.30 → you keep ~$24.86 (~86%).
  Merchant of record: Gumroad collects/remits sales tax, nothing for you to file.
- **Listing needs:** the short/long copy above, a cover (a `contact.png` or poster frame
  from a shipped film — real film output, not mockups), contents list
  (`SKILL.md` + installer + pinned engine + `premium/`: recipe sheet, 3 brand presets,
  client brief template), requirements (Node 20+, ffmpeg, agent with shell).
- **Payout:** confirm Nigeria payout rail (bank vs PayPal) in Gumroad's settings before
  launch; PayPal payouts cost 2% with a $100 minimum.
- **Free version on Gumroad:** skip it — free lives on Agensi (discovery) and GitHub.
  Gumroad is the paid counter only, so the two stores never compete on price.
