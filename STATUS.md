# STATUS — HURRY HARD! (best-curling-game-20261228-2125)

Built 2026-12-29 for blind round 1 cutoff 30 Dec 22:25 WIB. Not pushed, not
submitted — coordinator handles push/submit.

## Game
HURRY HARD! — Sweep, Guard, Takeout: 8-End Curling vs AI. Amber (player) vs
Teal (AI), 8 ends, 8 stones/team/end, hammer rotation, blank keeps hammer,
extra end on tie, hog-line/through removals, free-guard-zone rule enforced.
Physics: friction, late-biting curl (0.60 m on a draw), elastic collisions,
sweeping carries + straightens with visible brush trail and two sweepers.
AI searches draw/guard/freeze/takeout/peel through the real simulator with an
opening guard book; Rookie/Club/Champion + 2P hot-seat. Broadcast camera
(full sheet -> house push-in), house-cam PiP, end-by-end scoreboard, big
END/HAMMER/score bug. Synthesised WebAudio, zero assets, zero network.

## Verification
- `node tools/qa.mjs`: 27/27 PASS. Draw stops 0.03 m from button; curl ±0.60 m;
  sweeping -2.04 m -> +1.49 m and curl 0.56 -> 0.40 m; takeout removes shot
  stone; FGZ guard replaced; AI-vs-AI full match completes (9 ends incl. extra,
  144 deliveries, shot mix guard 29 / draw 32 / takeout 31 / hit-and-roll 26 /
  freeze 7 / peel 3, 150 collisions); Champion beats Rookie 6-0 over 6 matches.
- Screenshots 1280x720 JPG q88, all visually inspected and iterated:
  1-cover.jpg 161,984 B (end 8 last stone, brush trail, house big),
  2-aim.jpg 201,862 B, 3-sweep.jpg 159,362 B, 4-score.jpg 154,761 B.
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: dossier.json written (989,096 B).

## Notes / gaps
- ES modules need a static server (file:// blocks module CORS, same as kit
  starter); rules require static-server play, which works.
- README badges assume repo jamesmad07/hurry-hard — fix owner/repo in badge
  URLs if the coordinator pushes under a different name.
- vendor/makefun-game.ts copied unchanged from kit starter.
- .makefun/owner.json written as instructed.
