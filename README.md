# HURRY HARD! — Rival Skip Ladder, Called-Shot Drills & Ghost Replay (8-End Curling vs AI)

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**"Hurry hard!"** — the skip's shout that means *sweep, now*. This is a complete
8-end curling match, Amber vs Teal, up a **ladder of six rival skips** — Pippa
Vale the Gardener, Dex Morrow the Blanker, Ingrid Sol the Draw Artist, Rafael
Ortiz the Hammer, Yuki Tanaka the Freeze Surgeon, and Astrid Lund the Wall.
Each rival genuinely reads the ice: every candidate draw, guard, freeze,
takeout and peel is run through the real physics simulator before it is called,
and each style bends that search — the Gardener buries you behind guards, the
Hammer comes at your shot stone with takeout weight, the Surgeon freezes onto
your counter. Beat a rival to unlock the next; your W–L and the next rival are
on the panel all match, and the ladder persists between sessions. You aim with
the mouse, call the weight on a named meter (Guard / Draw / Hack / Board /
Peel), pick your turn, release — then hold to sweep, and watch the brush trail
polish the ice as the stone carries further and its line straightens.

Real rules, not decoration: 8 stones per team per end, hammer to the team that
did not score, blank ends keep the hammer, hog-line and through-the-house
removals, and the free-guard-zone rule — take out an early guard and it is
replaced while your stone is lifted. Tied after eight ends goes to an extra end
(labelled EXTRA END in the broadcast bug, never a second END 8/8).

Between ends, train on the **called-shot drill board**: six set-up positions —
button draw, centre guard, corner guard, freeze, takeout, hit-and-roll — each
calling one shot and grading where your stone actually settles, 0–3 stars
against target rings on the ice (a freeze that shoves their counter is capped;
a takeout only earns three stars if the shooter stays counting). Best stars
persist between sessions. Every delivery is also recorded for **ghost replay**:
press GHOST REPLAY and the last throw plays back as translucent ghost stones
over the live sheet, so you can re-watch the curl and the contact before
calling the next shot.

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
  **Enter** release · **L** rival ladder · **G** drills · **P** ghost replay ·
  **N** next drill · **M** mute · **R** rematch (retry in drills).
- **VS AI** faces the next rival on the ladder (Rookie → Club → Champion as you
  climb); **LADDER** opens the board to rematch a beaten skip or see who is
  locked above you; **2 PLAYERS** is hot-seat. The broadcast camera pushes in
  from the full sheet to the house as the stone travels, pulls back to the full
  sheet for ghost replay, and keeps a house-cam picture-in-picture while you aim.
- **DRILLS** opens the called-shot board (pick a drill, throw the call, earn
  stars, retry or move on; BACK TO MATCH restores your game untouched).
  **GHOST REPLAY** replays the last delivery as ghost stones.

## Inside

One job per file under `game/src/`: `physics.js` (pure simulation — friction,
late-biting curl, elastic stone collisions, scoring), `ai.js` (shot search over
the real simulator with an opening guard book), `ladder.js` (the six rival
skips: names, styles, shot biases, W–L progression and persistence),
`state.js` (ends, hammer, free-guard rule, extra-end label), `drills.js`
(called-shot drills: set-ups, star grading from settled stones, saved
progress), `replay.js` (ghost replay recording, interpolated playback, cancel),
`render.js` (arena, sheet, broadcast HUD, scoreboard with ladder card, ladder
and drill boards, ghost stones), `input.js`, `audio.js` (synthesised WebAudio),
`shots.js` (deterministic screenshot states with consistent staged progress),
`main.js` (match orchestration).
`node tools/qa.mjs` runs the headless QA bot: draw/curl/sweep/takeout checks
plus full AI-vs-AI 8-end matches — 27 checks, all green.
`node tools/qa-drills.mjs` proves every drill's called shot is makeable through
the simulator, grading punishes bad outcomes, stars persist, and ghost replay
interpolates — 26 checks, all green.
`node tools/qa-ladder.mjs` proves the six styles call different games on the
same ice (Gardener draws, Hammer takes out, Surgeon freezes), W–L unlocks
rivals in order and persists, and the extra-end/replay-cancel fixes hold —
30 checks, all green.

## Screenshots

1. **Cover** — last stone of end 8, Amber down 5–6 with hammer against next
   rival Ingrid Sol, drawing between the guards with sweepers on it, brush
   trail curving behind, and the ladder card showing NEXT RIVAL 3/6 · W 2–L 1
   beside DRILLS ★10 — the same staged progress as the drills shot.
2. **Aim** — full sheet filling the frame, curling prediction line to a landing
   ring on the button, the previous stone's ghost lane, weight meter, house cam.
3. **Sweep/takeout** — close-up just after granite contact: impact ring, the
   struck shot stone flying out, sweepers driving the takeout through.
4. **Drills** — wider frame, end 4 at 3–3 with hammer Teal in the bug: the
   called-shot drill board open on FREEZE at ★10/18 (matching the cover),
   star target rings on the ice, prediction line bending to the freeze spot,
   and the ghost replay of the last throw mid-lane.
