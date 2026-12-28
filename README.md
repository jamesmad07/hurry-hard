# HURRY HARD! — Sweep, Guard, Takeout: 8-End Curling vs AI

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**"Hurry hard!"** — the skip's shout that means *sweep, now*. This is a complete
8-end curling match, Amber vs Teal, against an AI skip that genuinely reads the
ice: every candidate draw, guard, freeze, takeout and peel is run through the
real physics simulator before it is called. You aim with the mouse, call the
weight on a named meter (Guard / Draw / Hack / Board / Peel), pick your turn,
release — then hold to sweep, and watch the brush trail polish the ice as the
stone carries further and its line straightens.

Real rules, not decoration: 8 stones per team per end, hammer to the team that
did not score, blank ends keep the hammer, hog-line and through-the-house
removals, and the free-guard-zone rule — take out an early guard and it is
replaced while your stone is lifted. Tied after eight ends goes to an extra end.

## Run it

```sh
python3 -m http.server 8080
# then open http://localhost:8080/game/
```

Desktop browser, keyboard and mouse. Fully offline after load: no build step,
no library, no external assets, zero network requests — the arena, crowd,
pebbled ice and every sound (stone rumble, granite clack, broom swish, crowd
swell, the skip's shout) are generated in code.

## How to play

- **Mouse** over the sheet moves the skip's broom; the dotted line is the true
  predicted path, curl included, with a landing ring where the stone stops.
- **DRAW / GUARD / TAKEOUT / PEEL** buttons call a shot and set weight and line;
  drag the **weight meter** to fine-tune, **IN-TURN / OUT-TURN** flips the curl.
- **RELEASE THE STONE**, then hold **SPACE** (or the mouse) to sweep: sweeping
  carries the stone further and straightens its bend. Sweep late, not early.
- Keys: **A/D** nudge line · **W/S** weight · **Q/E** turn · **1–4** shot type ·
  **Enter** release · **M** mute · **R** new match.
- **VS AI** at Rookie / Club / Champion, or **2 PLAYERS** hot-seat. The broadcast
  camera pushes in from the full sheet to the house as the stone travels, with a
  house-cam picture-in-picture while you aim.

## Inside

One job per file under `game/src/`: `physics.js` (pure simulation — friction,
late-biting curl, elastic stone collisions, scoring), `ai.js` (shot search over
the real simulator with an opening guard book), `state.js` (ends, hammer,
free-guard rule), `render.js` (arena, sheet, broadcast HUD, scoreboard),
`input.js`, `audio.js` (synthesised WebAudio), `shots.js` (deterministic
screenshot states), `main.js` (match orchestration). `node tools/qa.mjs` runs
the headless QA bot: draw/curl/sweep/takeout checks plus full AI-vs-AI 8-end
matches — 27 checks, all green.

## Screenshots

1. **Cover** — last stone of end 8, Amber down 5–6 with hammer, drawing between
   the guards with sweepers on it and the brush trail curving behind.
2. **Aim** — full sheet, curling prediction line, weight meter, house cam.
3. **Sweep/takeout** — granite on granite at contact, shot stone being removed.
4. **Score** — end 4 counted, Amber scores 3, hammer passing to Teal.
