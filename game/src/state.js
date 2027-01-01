// state.js — match state and the rules around the physics: ends, hammer,
// turn order, free-guard-zone protection and the scoreboard. Pure logic,
// no DOM, so the QA bot can play whole matches headlessly.
import { scoreEnd, inFreeGuardZone } from './physics.js';

export const TEAMS = [
  { name: 'AMBER', short: 'AMB', colour: '#f59e0b', dark: '#92400e', light: '#fcd34d' },
  { name: 'TEAL', short: 'TEA', colour: '#14b8a6', dark: '#115e59', light: '#5eead4' },
];
export const STONES_PER_END = 8;
export const ENDS_IN_MATCH = 8;

export function newMatch(mode = 'ai', difficulty = 1) {
  return {
    mode,                       // 'ai' (you are AMBER) or '2p' (hot-seat)
    difficulty,                 // 0 rookie, 1 club, 2 champion
    end: 1,
    hammer: 1,                  // TEAL throws last in end 1; you chase
    stones: [],                 // stones in play this end
    thrown: [0, 0],             // stones delivered per team this end
    scores: [],                 // per end: [redPoints, yellowPoints]
    phase: 'aim',               // aim | sliding | endDone | matchDone
    commentary: ['Hurry hard! Teal holds the hammer in end 1.'],
    lastShot: null,             // description of the previous delivery
    winner: null,
    extraEnds: 0,
    rivalId: null,              // ladder.js rival skip id in 'ai' mode
    venueId: null,              // season.js venue whose ice this match is on
  };
}

/** Whose delivery is it? Non-hammer throws first, then they alternate. */
export function currentTeam(m) {
  const total = m.thrown[0] + m.thrown[1];
  if (total >= STONES_PER_END * 2) return null;
  const first = 1 - m.hammer;
  return total % 2 === 0 ? first : m.hammer;
}
export function stonesLeft(m, team) { return STONES_PER_END - m.thrown[team]; }

/**
 * Broadcast label for the current end. A tied match goes past end 8, and
 * that end is an EXTRA END (EXTRA END 2, ...), never a second "END 8/8".
 */
export function endLabel(m) {
  if (m.phase === 'matchDone') return 'FINAL';
  if (m.end > ENDS_IN_MATCH) {
    const n = m.end - ENDS_IN_MATCH;
    return n > 1 ? `EXTRA END ${n}` : 'EXTRA END';
  }
  return `END ${m.end}/${ENDS_IN_MATCH}`;
}
export function totalScore(m, team) {
  return m.scores.reduce((sum, e) => sum + e[team], 0);
}
export function isHumanTurn(m) {
  return m.mode === '2p' || currentTeam(m) === 0;
}

/**
 * Snapshot the guards before a delivery so the free-guard-zone rule can be
 * enforced afterwards: before the fifth stone of the end, an opponent guard
 * in the FGZ may not be removed from play.
 */
export function guardSnapshot(m) {
  const team = currentTeam(m);
  const total = m.thrown[0] + m.thrown[1];
  if (total >= 4) return null; // rule lifts from the fifth stone on
  return m.stones
    .filter((s) => s.team !== team && inFreeGuardZone(s))
    .map((s) => ({ id: s.id, x: s.x, y: s.y }));
}

/**
 * After a shot settles: enforce the FGZ rule. If a protected guard was
 * knocked out of play, it is replaced where it sat and the delivered stone
 * is removed instead — the real rule, and a real tactical constraint.
 * Returns a note string when the rule bites, else null.
 */
export function enforceFreeGuard(m, snapshot, deliveredId) {
  if (!snapshot) return null;
  for (const g of snapshot) {
    const stone = m.stones.find((s) => s.id === g.id);
    if (stone && stone.out) {
      stone.out = false; stone.x = g.x; stone.y = g.y;
      stone.vx = 0; stone.vy = 0; stone.moving = false;
      const delivered = m.stones.find((s) => s.id === deliveredId);
      if (delivered) delivered.out = true;
      return 'Free-guard rule: guard replaced, delivered stone removed.';
    }
  }
  return null;
}

/**
 * Close the end: score it, move the hammer (the scoring team loses it, a
 * blank end keeps it), and either set up the next end or finish the match.
 * Tied after eight ends goes to an extra end, hammer unchanged.
 */
export function finishEnd(m) {
  const result = scoreEnd(m.stones);
  const row = [0, 0];
  if (result.team !== null) row[result.team] = result.points;
  m.scores.push(row);
  const endName = m.end > ENDS_IN_MATCH ? 'the extra end' : `end ${m.end}`;
  const summary = result.team === null
    ? `${endName[0].toUpperCase()}${endName.slice(1)} blanked — hammer stays with ${TEAMS[m.hammer].name}.`
    : `${TEAMS[result.team].name} scores ${result.points} in ${endName}.`;
  if (result.team !== null) m.hammer = 1 - result.team;
  const played = m.scores.length;
  const totals = [totalScore(m, 0), totalScore(m, 1)];
  if (played >= ENDS_IN_MATCH && totals[0] !== totals[1]) {
    m.phase = 'matchDone';
    m.winner = totals[0] > totals[1] ? 0 : 1;
  } else {
    if (played >= ENDS_IN_MATCH) m.extraEnds++;
    m.end = played + 1;
    m.stones = [];
    m.thrown = [0, 0];
    m.phase = 'aim';
  }
  return { ...result, row, summary, totals };
}

export function say(m, line) {
  m.commentary.unshift(line);
  if (m.commentary.length > 5) m.commentary.length = 5;
}
