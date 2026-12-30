// tools/qa-ladder.mjs — headless QA for the rival skip ladder and the
// audit fixes that travel with it. Proves the six named skips really call
// different games through the real ai.js shot search (same position,
// same difficulty, only the rival profile changes), that W-L progression
// unlocks rivals in order and persists, and that the extra-end label and
// ghost-replay cancel behave. Run: node tools/qa-ladder.mjs
import { makeStone } from '../game/src/physics.js';
import { chooseShot } from '../game/src/ai.js';
import { newMatch, endLabel } from '../game/src/state.js';
import {
  RIVAL_SKIPS, newLadderProgress, ladderRecord, nextRival, isUnlocked,
  isBeaten, recordLadderResult, loadLadderProgress, saveLadderProgress,
} from '../game/src/ladder.js';
import { GhostReplay } from '../game/src/replay.js';
import { mulberry32 } from '../game/src/random.js';

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  PASS ${name} ${detail}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

console.log('== six named rival skips ==');
check('six rivals on the ladder', RIVAL_SKIPS.length === 6,
  RIVAL_SKIPS.map((r) => r.name).join(', '));
check('names and styles are all distinct',
  new Set(RIVAL_SKIPS.map((r) => r.name)).size === 6
  && new Set(RIVAL_SKIPS.map((r) => r.style)).size === 6,
  RIVAL_SKIPS.map((r) => r.style).join(' / '));
check('difficulty never goes down the ladder',
  RIVAL_SKIPS.every((r, i) => i === 0 || r.difficulty >= RIVAL_SKIPS[i - 1].difficulty),
  RIVAL_SKIPS.map((r) => r.difficulty).join(','));
check('every rival has a real style profile',
  RIVAL_SKIPS.every((r) => r.blurb && r.bias
    && Object.keys(r.bias).length >= 6
    && r.openingGuard > 0 && r.noiseScale > 0 && r.chaos > 0));

console.log('== styles change the call (same ice, same difficulty) ==');
// Teal to throw, counting one, amber counters either side: guard, draw,
// freeze, hit-and-roll and takeout are all defensible — the profile
// decides. 30 seeded calls per rival at club difficulty.
function layout() {
  return [makeStone(1, 0.25, 0.15), makeStone(0, 0.9, -0.6), makeStone(0, -0.85, 0.8)];
}
const calls = {};
for (const rival of RIVAL_SKIPS) {
  const kinds = {};
  for (let seed = 0; seed < 30; seed++) {
    const plan = chooseShot(layout(), 1, 1, 3, false, mulberry32(500 + seed), rival);
    kinds[plan.kind] = (kinds[plan.kind] ?? 0) + 1;
  }
  calls[rival.id] = kinds;
  console.log(`  ${rival.name} (${rival.style}):`, JSON.stringify(kinds));
}
const of = (id, ...kinds) => kinds.reduce((n, k) => n + (calls[id][k] ?? 0), 0);
check('Gardener plays soft: draw/freeze, no takeouts',
  of('pippa-vale', 'draw', 'freeze') >= 25 && of('pippa-vale', 'takeout') === 0);
check('Blanker removes stones', of('dex-morrow', 'takeout', 'hit-and-roll') >= 25);
check('Draw Artist draws', of('ingrid-sol', 'draw') >= 25);
check('Hammer takes out', of('rafael-ortiz', 'takeout') >= 25);
check('Freeze Surgeon freezes', of('yuki-tanaka', 'freeze') >= 25);
check('The Wall hits and rolls', of('astrid-lund', 'hit-and-roll', 'takeout') >= 25);
check('at least four different favourite calls across the ladder',
  new Set(RIVAL_SKIPS.map((r) => Object.entries(calls[r.id])
    .sort((a, b) => b[1] - a[1])[0][0])).size >= 4);

// Opening stone: the Gardener's book plants a guard every time, the
// Hammer refuses to waste the first stone on one.
function openingKinds(rival) {
  const kinds = {};
  for (let seed = 0; seed < 20; seed++) {
    const plan = chooseShot([], 1, 1, 8, true, mulberry32(900 + seed), rival);
    kinds[plan.kind] = (kinds[plan.kind] ?? 0) + 1;
  }
  return kinds;
}
const gardenerOpen = openingKinds(RIVAL_SKIPS[0]);
const hammerOpen = openingKinds(RIVAL_SKIPS[3]);
check('Gardener opens with a guard', (gardenerOpen.guard ?? 0) === 20,
  JSON.stringify(gardenerOpen));
check('Hammer never opens with a guard', (hammerOpen.guard ?? 0) === 0,
  JSON.stringify(hammerOpen));

console.log('== W-L progression ==');
{
  const progress = newLadderProgress();
  check('fresh ladder is W 0-L 0, Pippa next',
    ladderRecord(progress).w === 0 && ladderRecord(progress).l === 0
    && nextRival(progress).rival.id === 'pippa-vale'
    && nextRival(progress).index === 0 && !nextRival(progress).cleared);
  check('only the next rival is unlocked',
    isUnlocked(progress, 'pippa-vale') && !isUnlocked(progress, 'dex-morrow')
    && !isUnlocked(progress, 'astrid-lund'));
  let result = recordLadderResult(progress, 'pippa-vale', false);
  check('a loss keeps the same rival next up',
    !result.advanced && nextRival(progress).rival.id === 'pippa-vale'
    && ladderRecord(progress).l === 1 && !isBeaten(progress, 'pippa-vale'));
  result = recordLadderResult(progress, 'pippa-vale', true);
  check('a win beats the rival and advances the ladder',
    result.advanced && isBeaten(progress, 'pippa-vale')
    && nextRival(progress).rival.id === 'dex-morrow'
    && ladderRecord(progress).w === 1 && ladderRecord(progress).l === 1);
  check('beaten rivals stay unlocked for rematches, locked stay locked',
    isUnlocked(progress, 'pippa-vale') && isUnlocked(progress, 'dex-morrow')
    && !isUnlocked(progress, 'ingrid-sol'));
  result = recordLadderResult(progress, 'pippa-vale', true);
  check('a rematch win never skips the queue',
    !result.advanced && nextRival(progress).rival.id === 'dex-morrow'
    && ladderRecord(progress).w === 2);
  for (const rival of RIVAL_SKIPS.slice(1)) recordLadderResult(progress, rival.id, true);
  const cleared = nextRival(progress);
  check('clearing the ladder leaves a champion rematch',
    cleared.cleared && cleared.rival.id === 'astrid-lund'
    && isUnlocked(progress, 'astrid-lund')
    && ladderRecord(progress).w === 7 && ladderRecord(progress).l === 1,
    JSON.stringify(ladderRecord(progress)));

  const store = new Map();
  const fake = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  saveLadderProgress(progress, fake);
  const loaded = loadLadderProgress(fake);
  check('ladder W-L and beaten list persist through storage',
    ladderRecord(loaded).w === 7 && loaded.beaten.length === 6
    && nextRival(loaded).cleared);
  const broken = { getItem: () => { throw new Error('nope'); }, setItem: () => {} };
  check('broken storage falls back to a fresh ladder',
    ladderRecord(loadLadderProgress(broken)).w === 0
    && nextRival(loadLadderProgress(broken)).rival.id === 'pippa-vale');
  const corrupt = { getItem: () => '{"record":{"pippa-vale":{"w":"x"}},"beaten":["nobody"]}' };
  const cleaned = loadLadderProgress(corrupt);
  check('corrupt saved ladder is sanitised',
    ladderRecord(cleaned).w === 0 && cleaned.beaten.length === 0);
}

console.log('== audit fixes: extra end + replay cancel ==');
{
  const m = newMatch('ai', 1);
  m.end = 8;
  check('end 8 labels as END 8/8', endLabel(m) === 'END 8/8', endLabel(m));
  m.end = 9;
  check('tied match labels EXTRA END, not END 8/8 again',
    endLabel(m) === 'EXTRA END', endLabel(m));
  m.end = 10;
  check('second extra end is numbered', endLabel(m) === 'EXTRA END 2', endLabel(m));
  m.phase = 'matchDone';
  check('finished match labels FINAL', endLabel(m) === 'FINAL');

  const replay = new GhostReplay();
  const stone = makeStone(0, -20, 0);
  replay.begin('draw', stone.id, 0);
  for (let i = 0; i <= 20; i++) {
    stone.x = -20 + i;
    replay.record(i / 10, [stone]);
  }
  check('recording in progress before cancel', replay.recording && replay.frames.length > 5);
  replay.cancel();
  check('cancel discards the partial recording',
    !replay.recording && !replay.hasRecording && replay.frames.length === 0
    && replay.sampleAt(0) === null && replay.deliveredPath().length === 0);
  replay.record(99, [stone]);
  check('record after cancel stays discarded', replay.frames.length === 0);
}

console.log(`\nQA ladder: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
