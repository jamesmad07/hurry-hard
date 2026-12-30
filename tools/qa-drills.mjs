// tools/qa-drills.mjs — headless QA for the called-shot drills and ghost
// replay. Proves every drill's called shot is makeable through the real
// physics simulator (preset aim earns stars), that grading punishes bad
// outcomes, that star progress persists, and that ghost replay recording
// interpolates playback correctly. Run: node tools/qa-drills.mjs
import { makeStone, simulateShot } from '../game/src/physics.js';
import {
  CALLED_SHOT_DRILLS, DRILL_MAX_STARS, evaluateDrill, newDrillProgress,
  recordDrillResult, totalDrillStars, firstUnfinishedDrill,
  loadDrillProgress, saveDrillProgress,
} from '../game/src/drills.js';
import { GhostReplay } from '../game/src/replay.js';

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  PASS ${name} ${detail}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

console.log('== called-shot drills: every preset call is makeable ==');
check('six drills on the board', CALLED_SHOT_DRILLS.length === 6
  && DRILL_MAX_STARS === 18, `${CALLED_SHOT_DRILLS.map((d) => d.id).join(', ')}`);
const kinds = new Set(CALLED_SHOT_DRILLS.map((d) => d.kind));
check('draw/guard/freeze/takeout all covered',
  ['draw', 'guard', 'freeze', 'takeout'].every((k) => kinds.has(k)), [...kinds].join(','));

for (const drill of CALLED_SHOT_DRILLS) {
  const setup = drill.setup.map((s) => makeStone(s.team, s.x, s.y));
  const sim = simulateShot(setup, {
    team: 0, aimY: drill.aim.aimY, speed: drill.aim.speed, spin: drill.aim.spin,
  });
  const result = evaluateDrill(drill, sim.stones, sim.delivered.id, setup.map((s) => s.id));
  check(`${drill.id} preset earns 3 stars`, result.stars === 3,
    `${result.headline} — ${result.detail}`);
}

console.log('== grading punishes bad outcomes ==');
// Wild takeout weight on the button draw: stone through the house, no star.
{
  const drill = CALLED_SHOT_DRILLS[0];
  const setup = drill.setup.map((s) => makeStone(s.team, s.x, s.y));
  const sim = simulateShot(setup, { team: 0, aimY: 0, speed: 9.4, spin: 1 });
  const result = evaluateDrill(drill, sim.stones, sim.delivered.id, setup.map((s) => s.id));
  check('through-the-house draw earns no star', result.stars === 0, result.detail);
}
// Freeze thrown at takeout weight shoves the counter: capped at 1 star.
{
  const drill = CALLED_SHOT_DRILLS.find((d) => d.id === 'freeze');
  const setup = drill.setup.map((s) => makeStone(s.team, s.x, s.y));
  const sim = simulateShot(setup, { team: 0, aimY: -0.5, speed: 8.6, spin: 1 });
  const result = evaluateDrill(drill, sim.stones, sim.delivered.id, setup.map((s) => s.id));
  check('shoved freeze is capped', result.stars <= 1, `${result.headline} — ${result.detail}`);
}
// Guard that hogs out earns nothing.
{
  const drill = CALLED_SHOT_DRILLS.find((d) => d.id === 'centre-guard');
  const setup = drill.setup.map((s) => makeStone(s.team, s.x, s.y));
  const sim = simulateShot(setup, { team: 0, aimY: 0, speed: 4.4, spin: 1 });
  const result = evaluateDrill(drill, sim.stones, sim.delivered.id, setup.map((s) => s.id));
  check('hogged guard earns no star', result.stars === 0, result.detail);
}

console.log('== star progress ==');
{
  const progress = newDrillProgress();
  check('fresh board is 0 stars', totalDrillStars(progress) === 0);
  check('first unfinished is drill 1', firstUnfinishedDrill(progress) === 0);
  const newBest = recordDrillResult(progress, 'button-draw', 2);
  check('recording a best works', newBest && totalDrillStars(progress) === 2);
  const worse = recordDrillResult(progress, 'button-draw', 1);
  check('worse attempt keeps the best', !worse && totalDrillStars(progress) === 2);
  recordDrillResult(progress, 'button-draw', 3);
  check('mastered drill advances the board', firstUnfinishedDrill(progress) === 1);
  // Persistence round-trip through a fake storage.
  const store = new Map();
  const fake = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  saveDrillProgress(progress, fake);
  const loaded = loadDrillProgress(fake);
  check('stars persist through storage', totalDrillStars(loaded) === 3
    && loaded.best['button-draw'] === 3);
  const broken = { getItem: () => { throw new Error('nope'); }, setItem: () => {} };
  check('broken storage falls back to fresh board',
    totalDrillStars(loadDrillProgress(broken)) === 0);
}

console.log('== ghost replay ==');
{
  const replay = new GhostReplay();
  check('empty replay has no recording', !replay.hasRecording && replay.sampleAt(0) === null);
  const stone = makeStone(0, -20, 0);
  const other = makeStone(1, 0.15, 0.1);
  replay.begin('FREEZE', stone.id, 100);
  // Simulate a delivery: stone slides from hack to house over 4 seconds.
  for (let i = 0; i <= 40; i++) {
    const t = i / 10;
    stone.x = -20 + (20.1) * (t / 4);
    stone.y = Math.sin(t) * 0.4;
    stone.angle = t;
    replay.record(100 + t, [stone, other]);
  }
  replay.finish(104, [stone, other]);
  check('recording captured', replay.hasRecording,
    `${replay.frames.length} frames, ${replay.duration.toFixed(1)}s`);
  check('duration is the delivery length', Math.abs(replay.duration - 4) < 0.01);
  const start = replay.sampleAt(0);
  const mid = replay.sampleAt(2);
  const end = replay.sampleAt(99); // clamped to the final frame
  const ghostAt = (sample) => sample.stones.find((s) => s.delivered);
  check('ghost starts at the hack', Math.abs(ghostAt(start).x + 20) < 0.01);
  check('ghost interpolates mid-lane', ghostAt(mid).x > -11 && ghostAt(mid).x < -9,
    `x=${ghostAt(mid).x.toFixed(2)}`);
  check('ghost ends settled in the house', Math.abs(ghostAt(end).x - 0.1) < 0.01
    && end.progress === 1);
  check('ghost lane path recorded', replay.deliveredPath().length > 20,
    `${replay.deliveredPath().length} points`);
  check('other stones ride along', mid.stones.length === 2
    && mid.stones.some((s) => s.team === 1 && Math.abs(s.x - 0.15) < 0.01));
}

console.log(`\nQA drills/replay: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
