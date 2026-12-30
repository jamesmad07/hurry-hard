// drills.js — CALLED-SHOT DRILLS: six called shots (button draw, centre
// and corner guards, freeze, takeout, hit-and-roll) graded 0-3 stars by
// where the stones actually settle in the real physics simulator. Each
// drill sets up a real position, calls one shot, and grades the outcome
// against target rings on the ice; best stars per drill persist in
// localStorage. Pure logic, no DOM, so tools/qa-drills.mjs can play every
// drill headlessly and prove each called shot is makeable.
import { SHEET, distToButton, inHouse, inFreeGuardZone, speedForStopDistance } from './physics.js';

export const CALLED_SHOT_DRILLS = [
  {
    id: 'button-draw', name: 'BUTTON DRAW', kind: 'draw',
    call: 'Draw onto the button, inside them',
    gradeHint: '★★★ within 0.30 m · ★★ 0.75 m · ★ 1.25 m',
    target: { x: 0, y: 0, label: 'BUTTON' },
    setup: [
      { team: 1, x: 0.85, y: 0.55 },   // teal counter to draw inside
      { team: 0, x: -2.9, y: -0.7 },   // amber guard already up
    ],
    aim: { aimY: -0.62, speed: speedForStopDistance(20), spin: 1, shotType: 'draw' },
  },
  {
    id: 'centre-guard', name: 'CENTRE GUARD', kind: 'guard',
    call: 'Centre guard over their shot stone',
    gradeHint: '★★★ on the spot · ★★ close · ★ in the zone',
    target: { x: -3.0, y: 0, label: 'CENTRE GUARD' },
    setup: [
      { team: 1, x: 0.2, y: 0.15 },    // teal shot stone to cover
      { team: 0, x: 0.95, y: -0.65 },  // amber counter
    ],
    aim: { aimY: -0.55, speed: speedForStopDistance(17.0), spin: 1, shotType: 'guard' },
  },
  {
    id: 'corner-guard', name: 'CORNER GUARD', kind: 'guard',
    call: 'Corner guard covering the draw lane',
    gradeHint: '★★★ on the spot · ★★ close · ★ in the zone',
    target: { x: -3.1, y: 0.95, label: 'CORNER GUARD' },
    setup: [
      { team: 0, x: 0.35, y: 0.8 },    // amber counter behind the lane
      { team: 1, x: -0.6, y: -0.75 },  // teal counter
    ],
    aim: { aimY: 0.35, speed: speedForStopDistance(16.9), spin: 1, shotType: 'guard' },
  },
  {
    id: 'freeze', name: 'FREEZE', kind: 'freeze',
    call: 'Freeze onto their counter — touch it',
    gradeHint: '★★★ touching · ★★ gap ≤0.35 m · ★ gap ≤0.70 m',
    target: { x: 0.17, y: -0.3, label: 'FREEZE SPOT' },
    targetStone: 0, // index into setup: the teal counter to freeze onto
    setup: [
      { team: 1, x: 0.55, y: -0.3 },   // teal counter: freeze onto its nose
      { team: 0, x: -0.75, y: 0.7 },   // amber counter
      { team: 1, x: -2.95, y: 0.65 },  // teal guard
      { team: 0, x: -3.3, y: -0.95 },  // amber guard
    ],
    aim: { aimY: -0.92, speed: speedForStopDistance(20.1), spin: 1, shotType: 'draw' },
  },
  {
    id: 'takeout', name: 'TAKEOUT', kind: 'takeout',
    call: 'Remove their shot stone, stay counting',
    gradeHint: '★★★ removed + stay · ★★ removed · ★ moved it',
    target: { x: 0.15, y: 0.1, label: 'SHOT STONE' },
    targetStone: 0,
    setup: [
      { team: 1, x: 0.15, y: 0.1 },    // teal shot stone on the button
      { team: 0, x: 0.95, y: -0.7 },   // amber counter
      { team: 1, x: -2.9, y: 0.5 },    // teal guard
    ],
    aim: { aimY: -0.06, speed: 8.3, spin: 1, shotType: 'takeout' },
  },
  {
    id: 'hit-and-roll', name: 'HIT & ROLL', kind: 'takeout',
    call: 'Hit their counter, roll behind cover',
    gradeHint: '★★★ removed + stay · ★★ removed · ★ moved it',
    target: { x: -0.25, y: 0.3, label: 'COUNTER' },
    targetStone: 0,
    setup: [
      { team: 1, x: -0.25, y: 0.3 },   // teal counter, top of the house
      { team: 0, x: 0.7, y: 0.75 },    // amber counter to roll toward
      { team: 0, x: -3.0, y: 0.85 },   // amber corner guard: the cover
      { team: 1, x: 1.1, y: -0.55 },   // teal back counter
    ],
    aim: { aimY: 0.12, speed: 7.7, spin: 1, shotType: 'takeout' },
  },
];

export const DRILL_MAX_STARS = CALLED_SHOT_DRILLS.length * 3;
const STORAGE_KEY = 'hurry-hard-called-shot-drills-v1';

/** Fresh progress: best stars per drill id, all zero. */
export function newDrillProgress() {
  const best = {};
  for (const d of CALLED_SHOT_DRILLS) best[d.id] = 0;
  return { best };
}

export function totalDrillStars(progress) {
  return CALLED_SHOT_DRILLS.reduce((sum, d) => sum + (progress?.best?.[d.id] ?? 0), 0);
}

/** Record a graded attempt; returns true when it sets a new best. */
export function recordDrillResult(progress, drillId, stars) {
  const clamped = Math.max(0, Math.min(3, Math.round(stars)));
  if (clamped > (progress.best[drillId] ?? 0)) {
    progress.best[drillId] = clamped;
    return true;
  }
  return false;
}

/** First drill not yet mastered at 3 stars (0 when the board is complete). */
export function firstUnfinishedDrill(progress) {
  const i = CALLED_SHOT_DRILLS.findIndex((d) => (progress?.best?.[d.id] ?? 0) < 3);
  return i === -1 ? 0 : i;
}

/** Load saved stars; any storage failure falls back to a fresh board. */
export function loadDrillProgress(storage) {
  const progress = newDrillProgress();
  try {
    const store = storage ?? globalThis.localStorage;
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return progress;
    const saved = JSON.parse(raw);
    for (const d of CALLED_SHOT_DRILLS) {
      const v = saved?.best?.[d.id];
      if (Number.isFinite(v)) progress.best[d.id] = Math.max(0, Math.min(3, Math.round(v)));
    }
  } catch { /* private mode / no storage: in-memory board still works */ }
  return progress;
}

/** Persist best stars; silently no-ops when storage is unavailable. */
export function saveDrillProgress(progress, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(STORAGE_KEY, JSON.stringify({ best: progress.best }));
  } catch { /* in-memory only */ }
}

function starsForDistance(d, three, two, one) {
  if (d <= three) return 3;
  if (d <= two) return 2;
  if (d <= one) return 1;
  return 0;
}

const STAR_TEXT = ['NO STAR', '★', '★★', '★★★'];

/**
 * Grade a settled drill attempt from the real final stone positions.
 * `stones` is the full stone list after the shot settles; `deliveredId`
 * is the thrown stone; `setupIds` are the setup stones' ids in setup
 * order, so the target stone can be found after it moves.
 * Returns { stars, headline, detail, metric }.
 */
export function evaluateDrill(drill, stones, deliveredId, setupIds = []) {
  const delivered = stones.find((s) => s.id === deliveredId);
  const targetStone = drill.targetStone !== undefined
    ? stones.find((s) => s.id === setupIds[drill.targetStone]) : null;
  if (!delivered) {
    return { stars: 0, headline: 'NO STAR', detail: 'The called stone never settled.', metric: null };
  }
  let stars = 0, detail = '', metric = null;

  if (drill.kind === 'draw') {
    const d = Math.hypot(delivered.x - drill.target.x, delivered.y - drill.target.y);
    metric = d;
    stars = delivered.out ? 0 : starsForDistance(d, 0.3, 0.75, 1.25);
    detail = delivered.out
      ? 'Stone out of play — draw weight, not takeout weight.'
      : `${d.toFixed(2)} m from the button${inHouse(delivered) ? ', counting' : ''}.`;
  } else if (drill.kind === 'guard') {
    const d = Math.hypot(delivered.x - drill.target.x, delivered.y - drill.target.y);
    metric = d;
    stars = delivered.out ? 0 : starsForDistance(d, 0.35, 0.8, 1.3);
    if (stars > 0 && !inFreeGuardZone(delivered)) stars = Math.min(stars, 1);
    detail = delivered.out
      ? 'Guard lost — it has to stop in front of the house.'
      : `${d.toFixed(2)} m from the guard spot${inFreeGuardZone(delivered) ? ', in the free-guard zone' : ''}.`;
  } else if (drill.kind === 'freeze') {
    if (!targetStone || delivered.out || !inHouse(delivered)) {
      detail = delivered.out
        ? 'Stone out of play — a freeze is draw weight with touch.'
        : 'Not in the house — the freeze never arrived.';
    } else {
      const centres = Math.hypot(delivered.x - targetStone.x, delivered.y - targetStone.y);
      const gap = Math.max(0, centres - SHEET.stoneR * 2);
      const moved = Math.hypot(targetStone.x - drill.setup[drill.targetStone].x,
        targetStone.y - drill.setup[drill.targetStone].y);
      metric = gap;
      stars = starsForDistance(gap, 0.12, 0.35, 0.7);
      if (moved > 0.45) stars = Math.min(stars, 1); // shoved it: not a freeze
      detail = `${gap.toFixed(2)} m gap to their counter`
        + `${moved > 0.45 ? `, but you moved it ${moved.toFixed(2)} m` : ', counter unmoved'}.`;
    }
  } else if (drill.kind === 'takeout') {
    const start = drill.setup[drill.targetStone];
    const moved = targetStone && !targetStone.out
      ? Math.hypot(targetStone.x - start.x, targetStone.y - start.y) : Infinity;
    const removed = !targetStone || targetStone.out || !inHouse(targetStone);
    const stayed = !delivered.out && inHouse(delivered);
    metric = removed ? 0 : moved;
    if (removed && stayed) stars = 3;
    else if (removed) stars = 2;
    else if (moved >= 0.5) stars = 1;
    detail = removed
      ? (stayed ? 'Shot stone removed, shooter stays counting.'
        : 'Shot stone removed, shooter rolled out.')
      : `Their stone still counts (moved ${moved.toFixed(2)} m).`;
  }

  return {
    stars,
    headline: `${STAR_TEXT[stars]} ${drill.name}`,
    detail,
    metric,
    buttonDistance: distToButton(delivered),
  };
}
