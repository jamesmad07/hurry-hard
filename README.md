# HURRY HARD! — Season Tour, Rival Ladder, Drills & Ghost Replay (8-End Curling vs AI)

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jamesmad07/hurry-hard/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**"Hurry hard!"** — the skip's shout that means *sweep, now*. This is a complete
8-end curling match, Amber vs Teal, on a **season tour of six venues** — Willow
Creek Club, Harborview Arena, the Aurora Dome, Foundry Hall, Glacier Point and
the Summit Championship Rink — each defended by a **rival skip**: Pippa Vale the
Gardener, Dex Morrow the Blanker, Ingrid Sol the Draw Artist, Rafael Ortiz the
Hammer, Yuki Tanaka the Freeze Surgeon, and Astrid Lund the Wall. The ice is
genuinely different at every stop: heavy Foundry ice kills a draw metres short
of where slick Glacier Point carries it, and the big-curl Summit sheet bends a
stone twice as far as Willow Creek. The season map shows each venue's ice
speed/curl bars; the AI reads the same ice (its draw weight follows the
sheet's friction), and so does your aim prediction. Each rival also genuinely
reads the position: every candidate draw, guard, freeze, takeout and peel is
run through the real physics simulator before it is called, and each style
bends that search — the Gardener buries you behind guards, the Hammer comes at
your shot stone with takeout weight, the Surgeon freezes onto your counter.
Beat a rival at their home rink to unlock the next stop; your W–L, the next
rival and the venue card are on the panel all match, and progress persists
between sessions. **Twelve achievements** (Button Kiss, Guard Wall, Takeout
Artist, The Steal, Sweep Hero, Drill Master…) are earned from real settled
positions and toast as medals when you earn them, and **shot telemetry** after
every delivery reports release speed, measured curl drift and sweep time. You
aim with the mouse, call the weight on a named meter (Guard / Draw / Hack /
Board / Peel), pick your turn, release — then hold to sweep, and watch the
brush trail polish the ice as the stone carries further and its line
straightens.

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
  **Enter** release · **T** season tour map · **L** rival ladder · **G** drills ·
  **P** ghost replay · **N** next drill · **M** mute · **R** rematch (retry in drills).
- **VS AI** faces the next rival at their home venue (Rookie → Club → Champion
  as you climb); **SEASON MAP** shows the six tour stops with their ice and
  lets you travel to any unlocked rink; **LADDER** opens the board to rematch a
  beaten skip or see who is locked above you; **2 PLAYERS** is hot-seat. The broadcast camera pushes in
  from the full sheet to the house as the stone travels, pulls back to the full
  sheet for ghost replay, and keeps a house-cam picture-in-picture while you aim.
- **DRILLS** opens the called-shot board (pick a drill, throw the call, earn
  stars, retry or move on; BACK TO MATCH restores your game untouched).
  **GHOST REPLAY** replays the last delivery as ghost stones.

## Inside

One job per file under `game/src/`: `physics.js` (pure simulation — friction,
late-biting curl, elastic stone collisions, scoring, venue ice profiles),
`ai.js` (shot search over the real simulator with an opening guard book),
`season.js` (the six tour venues: ice friction/curl per rink, palettes, ice
bars, shot telemetry), `ladder.js` (the six rival skips: names, styles, shot
biases, W–L progression and persistence), `achievements.js` (twelve medals,
triggers from settled positions, saved progress), `state.js` (ends, hammer,
free-guard rule, extra-end label), `drills.js` (called-shot drills: set-ups,
star grading from settled stones, saved progress), `replay.js` (ghost replay
recording, interpolated playback, cancel), and the renderer split by job —
`render-stage.js` (stage geometry, text/button primitives, click rects),
`render-sheet.js` (arena, textured ice, house, granite, brush lane, ghost
stones), `render-figures.js` (sweepers and thrower), `render-hud.js` (score
bug, scoreboard, season card, drill/ladder/season boards, controls),
`render.js` (frame composer) — plus `input.js`, `audio.js` (synthesised
WebAudio), `shots.js` (deterministic screenshot states with consistent staged
progress) and `main.js` (match orchestration).
`node tools/qa.mjs` runs the headless QA bot: draw/curl/sweep/takeout checks
plus full AI-vs-AI 8-end matches — 27 checks, all green.
`node tools/qa-drills.mjs` proves every drill's called shot is makeable through
the simulator, grading punishes bad outcomes, stars persist, and ghost replay
interpolates — 26 checks, all green.
`node tools/qa-ladder.mjs` proves the six styles call different games on the
same ice (Gardener draws, Hammer takes out, Surgeon freezes), W–L unlocks
rivals in order and persists, and the extra-end/replay-cancel fixes hold —
30 checks, all green.
`node tools/qa-season.mjs` proves venue ice really changes the physics (the
same release carries 4 m further on Glacier Point than Foundry Hall, bends
twice as far at the Summit), the AI's draw weight follows the venue, every
achievement trigger fires only for the human, and telemetry measures curl
drift from the real trail — 24 checks, all green.

## Screenshots

1. **Cover** — last stone of end 8 at the Aurora Dome, Amber down 5–6 with
   hammer against next rival Ingrid Sol, drawing between the guards with both
   sweepers clear of the granite, brush trail curving behind, and the season
   card showing venue ice bars, NEXT 3/6 Ingrid Sol · W2–L1 and MEDALS 7/12
   beside DRILLS ★10.
2. **Aim** — full sheet filling the frame between tiered stands and sponsor
   boards, curling prediction line to a landing ring on the button, the
   previous stone's ghost lane, weight meter, house cam.
3. **Sweep/takeout** — close-up just after granite contact: impact ring, the
   struck shot stone flying out, sweepers driving the takeout through.
4. **Season** — end 5 at 4–3 with hammer Amber in the bug, a draw sliding
   between the guards on the Aurora ice, and the season tour map open: six
   venue stops with mini sheets, ice speed/curl bars, BEATEN / HERE / LOCKED
   states, and the achievement medal row at 7/12.
