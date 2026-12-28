// tools/qa.mjs — headless QA bot. Imports the game's pure physics, AI and
// rules modules and verifies the mechanics the screenshots promise:
// draw weight reaches the house, stones curl, sweeping carries and
// straightens, takeouts remove shot stone, guards survive the free-guard
// rule, scoring and hammer rotation are right, and the AI can play a
// complete 8-end match against itself without breaking a rule.
// Run: node tools/qa.mjs
import {
  SHEET, makeStone, simulateShot, scoreEnd, inHouse, distToButton, DRAW_SPEED,
} from '../game/src/physics.js';
import {
  newMatch, currentTeam, stonesLeft, guardSnapshot, enforceFreeGuard,
  finishEnd, totalScore, ENDS_IN_MATCH,
} from '../game/src/state.js';
import { chooseShot } from '../game/src/ai.js';
import { mulberry32 } from '../game/src/random.js';

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  PASS ${name} ${detail}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

console.log('== physics ==');
// Draw weight to the button, aimed off against the curl.
const draw = simulateShot([], { team: 0, aimY: -0.6, speed: DRAW_SPEED, spin: 1 });
check('draw reaches the house', inHouse(draw.delivered),
  `stopped (${draw.delivered.x.toFixed(2)}, ${draw.delivered.y.toFixed(2)})`);
check('draw finishes near the button', distToButton(draw.delivered) < 0.45,
  `distance ${distToButton(draw.delivered).toFixed(2)}m`);

// Curl: straight release bends sideways, opposite spin bends the other way.
const curlIn = simulateShot([], { team: 0, aimY: 0, speed: DRAW_SPEED, spin: 1 });
const curlOut = simulateShot([], { team: 0, aimY: 0, speed: DRAW_SPEED, spin: -1 });
check('in-turn curls', curlIn.delivered.y > 0.35, `bent ${curlIn.delivered.y.toFixed(2)}m`);
check('out-turn curls the other way', curlOut.delivered.y < -0.35,
  `bent ${curlOut.delivered.y.toFixed(2)}m`);

// Sweeping carries the stone further and straightens its line.
const plain = simulateShot([], { team: 0, aimY: 0, speed: 6.0, spin: 1 });
const swept = simulateShot([], { team: 0, aimY: 0, speed: 6.0, spin: 1, sweepFrom: -12, sweepTo: 2 });
check('sweeping carries further', swept.delivered.x > plain.delivered.x + 0.8,
  `${plain.delivered.x.toFixed(2)}m -> ${swept.delivered.x.toFixed(2)}m`);
check('sweeping straightens the line', Math.abs(swept.delivered.y) < Math.abs(plain.delivered.y),
  `curl ${plain.delivered.y.toFixed(2)}m -> ${swept.delivered.y.toFixed(2)}m`);

// Guard weight stops in front of the house.
const guard = simulateShot([], { team: 0, aimY: -0.15, speed: Math.sqrt(2 * 16.9), spin: 1 });
check('guard stops in front of the house',
  guard.delivered.x > SHEET.hogX && guard.delivered.x < -1.9 && !guard.delivered.out,
  `stopped x=${guard.delivered.x.toFixed(2)}`);

// Takeout: heavy weight removes the opponent shot stone.
const oppShot = makeStone(1, 0.15, 0.1);
const takeout = simulateShot([oppShot], { team: 0, aimY: -0.06, speed: 8.3, spin: 1 });
const struck = takeout.stones.find((s) => s.team === 1);
check('takeout makes contact', takeout.collisions >= 1, `${takeout.collisions} collision(s)`);
check('takeout removes shot stone', struck.out || !inHouse(struck),
  `opponent finished (${struck.x.toFixed(2)}, ${struck.y.toFixed(2)}) out=${struck.out}`);

// Hog line: a stone that dies short and touches nothing is removed.
const hogged = simulateShot([], { team: 0, aimY: 0, speed: 4.6, spin: 1 });
check('hogged stone is removed', hogged.delivered.out === true,
  `stopped x=${hogged.delivered.x.toFixed(2)}`);

// Through the house: peel weight exits the back.
const through = simulateShot([], { team: 0, aimY: 0, speed: 9.2, spin: 1 });
check('through stone is removed', through.delivered.out === true);

console.log('== scoring and hammer ==');
function layout(list) { return list.map(([t, x, y]) => makeStone(t, x, y)); }
let r = scoreEnd(layout([[0, 0.1, 0], [0, 0.5, 0.3], [1, 0.9, -0.4]]));
check('two counters score two', r.team === 0 && r.points === 2, JSON.stringify(r.points));
r = scoreEnd(layout([[1, 0.2, 0], [0, 0.4, 0]]));
check('shot stone only scores one', r.team === 1 && r.points === 1);
r = scoreEnd(layout([[0, -3, 0], [1, -2.5, 0.5]]));
check('empty house blanks', r.team === null && r.points === 0);
r = scoreEnd(layout([[0, 1.95, 0]]));
check('stone biting the 12-foot counts', r.team === 0 && r.points === 1);

const m = newMatch('ai', 1);
check('teal starts with hammer', m.hammer === 1);
check('amber throws first', currentTeam(m) === 0);
m.stones = layout([[0, 0.1, 0], [1, 0.8, 0]]);
let endResult = finishEnd(m);
check('scoring team loses hammer', m.hammer === 1 && endResult.row[0] === 1);
m.stones = layout([[0, -3, 0]]);
endResult = finishEnd(m);
check('blank end keeps hammer', m.hammer === 1 && endResult.row[0] === 0 && endResult.row[1] === 0);

// Free-guard-zone rule: early takeout of a guard is undone.
const fgz = newMatch('ai', 1);
const guardStone = makeStone(1, -3.0, 0.2);
fgz.stones = [guardStone];
fgz.thrown = [1, 1]; // third stone of the end: rule still active
const snap = guardSnapshot(fgz);
const deliveredStone = makeStone(0, 0.5, 0);
fgz.stones.push(deliveredStone);
guardStone.out = true; guardStone.x = 3.5;
const note = enforceFreeGuard(fgz, snap, deliveredStone.id);
check('free guard is replaced', !!note && !guardStone.out && guardStone.x === -3.0);
check('offending stone is removed', deliveredStone.out === true);

console.log('== AI plays a full 8-end match ==');
const rng = mulberry32(42);
const match = newMatch('ai', 2);
let deliveries = 0, collisions = 0, kinds = {};
const started = Date.now();
while (match.phase !== 'matchDone' && deliveries < 400) {
  const team = currentTeam(match);
  if (team === null) { finishEnd(match); continue; }
  const snap2 = guardSnapshot(match);
  const plan = chooseShot(match.stones, team, match.difficulty,
    stonesLeft(match, team), match.hammer === team, rng);
  kinds[plan.kind] = (kinds[plan.kind] ?? 0) + 1;
  const sim = simulateShot(match.stones, {
    team, aimY: plan.aimY, speed: plan.speed, spin: plan.spin,
    ...(plan.sweep ? { sweepFrom: -4.5, sweepTo: 0 } : {}),
  });
  collisions += sim.collisions;
  match.stones = sim.stones;
  match.thrown[team]++;
  deliveries++;
  enforceFreeGuard(match, snap2, sim.delivered.id);
  if (match.thrown[0] + match.thrown[1] >= 16) finishEnd(match);
}
check('match completes', match.phase === 'matchDone',
  `${match.scores.length} ends, ${deliveries} deliveries, ${Date.now() - started}ms`);
check('at least 8 ends played', match.scores.length >= ENDS_IN_MATCH,
  `ends=${match.scores.length}`);
check('someone wins', match.winner !== null && totalScore(match, match.winner) > totalScore(match, 1 - match.winner),
  `AMBER ${totalScore(match, 0)} — TEAL ${totalScore(match, 1)}`);
check('AI uses varied shots', Object.keys(kinds).length >= 3, JSON.stringify(kinds));
check('stones actually collide', collisions > 10, `${collisions} collisions`);
console.log('  scoreboard:', match.scores.map((row) => row.join('-')).join(' '));

console.log('== AI strength sanity (champion vs rookie, 6 matches) ==');
let champWins = 0, rookieWins = 0;
for (let game = 0; game < 6; game++) {
  const r2 = mulberry32(1000 + game);
  const mm = newMatch('ai', 2);
  let guard2 = 0;
  while (mm.phase !== 'matchDone' && guard2++ < 400) {
    const team = currentTeam(mm);
    if (team === null) { finishEnd(mm); continue; }
    const difficulty = team === 0 ? 2 : 0; // amber champion, teal rookie
    const plan = chooseShot(mm.stones, team, difficulty,
      stonesLeft(mm, team), mm.hammer === team, r2);
    const sim = simulateShot(mm.stones, {
      team, aimY: plan.aimY, speed: plan.speed, spin: plan.spin,
      ...(plan.sweep ? { sweepFrom: -4.5, sweepTo: 0 } : {}),
    });
    mm.stones = sim.stones;
    mm.thrown[team]++;
    if (mm.thrown[0] + mm.thrown[1] >= 16) finishEnd(mm);
  }
  if (mm.winner === 0) champWins++; else rookieWins++;
}
check('champion usually beats rookie', champWins >= rookieWins,
  `champion ${champWins} — rookie ${rookieWins}`);

console.log(`\nQA: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
