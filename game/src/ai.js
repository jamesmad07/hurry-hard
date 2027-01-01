// ai.js — the opposing skip. It does not fake shots: every candidate
// delivery (draw, guard, freeze, takeout, peel) is run through the real
// physics simulator and the resulting position is evaluated, so the AI
// genuinely reads curl, weight and collisions. Difficulty is execution
// noise plus how deep the candidate search goes, and an optional rival
// profile from ladder.js (guard/draw/freeze/takeout appetite, opening
// book weight, noise and call randomness) gives each named skip on the
// rival ladder a calling style the shot search actually obeys.
import { SHEET, simulateShot, scoreEnd, distToButton, inHouse, expectedCurl, speedForStopDistance } from './physics.js';

/**
 * Evaluate a stone layout from `team`'s point of view. Counting stones and
 * shot stone dominate; guards in front of counting stones and stones buried
 * behind cover earn a bonus; opponent stones in the house cost.
 */
export function evaluatePosition(stones, team) {
  const opp = 1 - team;
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3.2 + result.points * 2.4;
  else if (result.team === opp) value -= 3.2 + result.points * 2.4;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    if (inHouse(s)) {
      const worth = Math.max(0, 2.1 - d) * 1.15;
      value += s.team === team ? worth : -worth;
    } else if (s.x > SHEET.hogX && s.x < -0.4 && Math.abs(s.y) < 1.7) {
      // A guard: worth more when it shelters something of ours.
      const shelters = stones.some((o) => o.team === s.team && inHouse(o)
        && Math.abs(o.y - s.y) < 0.55 && o.x > s.x);
      const worth = shelters ? 0.85 : 0.38;
      value += s.team === team ? worth : -worth * 0.8;
    }
  }
  return value;
}

function drawCandidate(targetX, targetY, spin, extraSpeed = 0) {
  // Aim off against the curl so the stone bends onto the target.
  const dist = targetX - SHEET.hackX;
  // Venue ice: draw weight follows the sheet under the stone, so a fast
  // rink gets a softer hand and heavy ice gets more weight.
  const speed = speedForStopDistance(dist) + extraSpeed;
  const curl = expectedCurl(Math.max(speed, 4.5), spin);
  return { aimY: targetY - curl, speed, spin, kind: 'draw' };
}
function hitCandidate(target, spin, speed) {
  const curl = expectedCurl(speed, spin);
  return { aimY: target.y - curl * 0.92, speed, spin, kind: 'takeout' };
}

/**
 * Choose a delivery for `team`. `stonesLeft` includes this stone; with the
 * hammer and the last stone the AI plays for the win, without it, it plays
 * to steal or blank. Returns { aimY, speed, spin, kind, sweep } where sweep
 * says whether the AI sweepers should work the stone.
 */
export function chooseShot(stones, team, difficulty, stonesLeft, hasHammer, rng, profile = null) {
  const opp = 1 - team;
  const live = stones.filter((s) => !s.out);
  const oppInHouse = live.filter((s) => s.team === opp && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const ownInHouse = live.filter((s) => s.team === team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const oppGuards = live.filter((s) => s.team === opp && !inHouse(s)
    && s.x > SHEET.hogX && s.x < -0.4 && Math.abs(s.y) < 1.7);
  const counting = scoreEnd(live);
  const lastStone = stonesLeft === 1;

  const candidates = [];
  for (const spin of [1, -1]) {
    candidates.push({ ...drawCandidate(0, 0, spin), label: 'draw to the button' });
    candidates.push({ ...drawCandidate(0.55, spin * 0.55, spin), label: 'draw to the back of the house' });
    candidates.push({ ...drawCandidate(-0.75, -spin * 0.5, spin), label: 'draw to the top of the house' });
    candidates.push({ ...drawCandidate(0.35, spin * 1.05, spin), label: 'draw to the side of the house' });
    candidates.push({ ...drawCandidate(-3.1, spin * 0.35, spin), kind: 'guard', label: 'centre guard' });
    candidates.push({ ...drawCandidate(-2.5, spin * 1.05, spin), kind: 'guard', label: 'corner guard' });
  }
  for (const target of oppInHouse.slice(0, 3)) {
    for (const spin of [1, -1]) {
      candidates.push({ ...hitCandidate(target, spin, 8.3), label: 'takeout' });
      candidates.push({ ...hitCandidate(target, spin, 7.45), kind: 'hit-and-roll', label: 'hit and roll' });
      // Freeze: draw weight onto the nose of the opponent stone.
      candidates.push({ ...drawCandidate(target.x - 0.42, target.y, spin, 0.35), kind: 'freeze', label: 'freeze' });
    }
  }
  for (const guard of oppGuards.slice(0, 2)) {
    for (const spin of [1, -1]) {
      candidates.push({ ...hitCandidate(guard, spin, 8.9), kind: 'peel', label: 'peel the guard' });
    }
  }
  // With hammer and a blank available early, a heavy peel keeps the hammer.
  if (hasHammer && counting.team === null && !lastStone && oppInHouse.length === 0) {
    candidates.push({ aimY: 0.4, speed: 9.4, spin: 1, kind: 'peel', label: 'blank the end' });
  }

  const noise = ([0.24, 0.09, 0.02][difficulty] ?? 0.09) * (profile?.noiseScale ?? 1);
  let best = null;
  for (const c of candidates) {
    const sim = simulateShot(live, { team, aimY: c.aimY, speed: c.speed, spin: c.spin });
    let value = evaluatePosition(sim.stones, team);
    // Tactical nudges the raw position score cannot see.
    if (lastStone && hasHammer && counting.team === opp && c.kind === 'guard') value -= 2;
    if (lastStone && !hasHammer && counting.team === team && c.kind === 'takeout') value -= 1;
    if (c.kind === 'guard' && ownInHouse.length > 0) value += 0.9;
    if (c.kind === 'guard' && stonesLeft >= 6 && counting.team === team) value += 1.1;
    if (c.kind === 'guard' && stonesLeft >= 7 && hasHammer) value += 0.55;
    if (c.kind === 'draw' && oppInHouse.length === 0) value += 0.4;
    // Opening book: one-ply evaluation cannot see that an early draw just
    // gets taken out, so the first stones of an end go up as guards,
    // exactly as a real skip calls it.
    if (c.kind === 'guard' && stonesLeft >= 7) value += 9.5 * (profile?.openingGuard ?? 1);
    if (c.kind === 'guard' && stonesLeft === 6 && ownInHouse.length === 0) value += 2.2;
    if (c.kind === 'peel' && oppGuards.length === 0 && counting.team !== null) value -= 0.6;
    // Rival style: the Gardener's guards and the Hammer's takeouts are
    // worth more to them than the raw position score says (ladder.js).
    if (profile?.bias) value += profile.bias[c.kind] ?? 0;
    value += (rng() - 0.5) * (difficulty === 0 ? 2.6 : difficulty === 1 ? 0.7 : 0.08)
      * (profile?.chaos ?? 1);
    if (!best || value > best.value) best = { ...c, value };
  }
  // Execution error: the skip calls it right, the hand is human.
  const aimError = (rng() + rng() - 1) * noise;
  const speedError = (rng() + rng() - 1) * noise * 1.5;
  return {
    aimY: best.aimY + aimError,
    speed: Math.max(4.2, best.speed + speedError),
    spin: best.spin,
    kind: best.kind,
    label: best.label,
    sweep: best.kind === 'draw' || best.kind === 'freeze' || best.kind === 'guard',
  };
}
