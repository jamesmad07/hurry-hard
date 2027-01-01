// shots.js — deterministic screenshot states (?shot=cover|aim|sweep|season).
// Each is a real game position built from the same state the game plays
// with, framed at a different scale and moment so the contact sheet tells
// four different stories: cover is the last stone of end 8 entering the
// house between the guards with both big sweepers clear of the granite,
// at the Aurora Dome (stop 3 of the season tour) with the season card
// showing venue ice bars, NEXT RIVAL INGRID SOL at W 2–L 1 and 7/12
// medals; aim is the full sheet with the curling prediction line,
// landing ring and the previous stone's ghost lane; sweep is a takeout
// close-up just after granite contact, the struck stone flying out
// through the impact ring; season pulls wide for the season tour map —
// six venue stops with mini sheets, ice speed/curl bars and lock states,
// the achievement medal row, and a live delivery on the Aurora ice.
// Every shot keeps the sheet from above, the house, both teams' stones,
// a brush lane and the END / HAMMER / score bug in frame, and every
// shot stages the SAME progress — drills ★10/18, ladder W 2–L 1, seven
// medals — so no panel contradicts another.
import { makeStone } from './physics.js';
import { newMatch } from './state.js';
import { CALLED_SHOT_DRILLS, newDrillProgress } from './drills.js';
import { newLadderProgress } from './ladder.js';
import { achievementById } from './achievements.js';

/** Staged drill progress, identical in all four screenshots: ★10/18. */
function stagedDrillProgress() {
  const progress = newDrillProgress();
  progress.best = {
    'button-draw': 3, 'centre-guard': 2, 'corner-guard': 3,
    freeze: 2, takeout: 0, 'hit-and-roll': 0,
  };
  return progress;
}

/**
 * Staged ladder progress, identical in all four screenshots: Pippa and
 * Dex beaten, one loss to the next rival Ingrid Sol — W 2–L 1, and the
 * match in frame is the rematch against her.
 */
function stagedLadderProgress() {
  const progress = newLadderProgress();
  progress.beaten = ['pippa-vale', 'dex-morrow'];
  progress.record['pippa-vale'] = { w: 1, l: 0 };
  progress.record['dex-morrow'] = { w: 1, l: 0 };
  progress.record['ingrid-sol'] = { w: 0, l: 1 };
  return progress;
}

function place(match, team, x, y, angle) {
  const s = makeStone(team, x, y, angle > 0 ? 1 : -1);
  s.angle = angle;
  match.stones.push(s);
  return s;
}
function curvedTrail(x0, y0, x1, y1, bend) {
  const pts = [];
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    pts.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
    });
  }
  return pts;
}
function base(end, hammer, scores, thrown) {
  const m = newMatch('ai', 1);
  m.end = end; m.hammer = hammer; m.scores = scores; m.thrown = thrown;
  m.rivalId = 'ingrid-sol'; // the staged next rival, in every shot
  m.venueId = 'aurora-dome'; // her home rink: stop 3 of the season tour
  return m;
}
/** Staged medals, identical in all four screenshots: 7 of 12 earned. */
function stagedAchievements() {
  return {
    unlocked: ['first-counter', 'button-kiss', 'guard-wall',
      'takeout-artist', 'sweep-hero', 'double', 'ladder-climber'],
  };
}
function staged() {
  return {
    drillProgress: stagedDrillProgress(),
    ladderProgress: stagedLadderProgress(),
    achievementProgress: stagedAchievements(),
    latestAchievement: achievementById('ladder-climber'),
    telemetry: { releaseSpeed: 6.4, curlDrift: 0.58, sweepSeconds: 2.3, carry: 19.8 },
  };
}

export function buildShot(name) {
  if (name === 'cover') {
    // End 8, TEAL leads 6-5, AMBER has the hammer and the last stone of
    // the match, sliding between the guards into the house, sweepers on it.
    const m = base(8, 0, [[0, 2], [2, 0], [0, 1], [1, 0], [0, 2], [2, 0], [0, 1]], [7, 8]);
    m.phase = 'sliding';
    place(m, 1, 0.18, 0.22, 0.7);    // teal shot stone on the button
    place(m, 1, -0.52, -0.68, -0.4); // teal second counter
    place(m, 0, 0.78, -0.42, 1.9);   // amber counter, back of house
    place(m, 0, -0.45, 1.28, 2.6);   // amber top house, clear of sweepers
    place(m, 1, 1.18, 0.78, -1.8);   // teal back house
    place(m, 0, -2.85, 0.98, 0.3);   // amber corner guard
    place(m, 1, -3.05, -0.82, -2.2); // teal centre guard
    place(m, 1, -1.95, 1.58, 1.2);   // teal wide guard
    const delivered = place(m, 0, -2.12, 0.08, 2.4);
    delivered.vx = 2.35; delivered.vy = -0.1; delivered.moving = true; delivered.delivered = true;
    m.commentary = ['Aurora Dome, last stone — draw it between the guards!',
      'Teal counts two. Amber needs two to win, one to tie.'];
    return {
      match: m, delivered, sweeping: true,
      camera: { cx: -1.2, cy: 0, scale: 90 },
      trail: curvedTrail(-9.5, -0.9, -2.12, 0.08, -0.55),
      banner: { title: 'LAST STONE — END 8', sub: 'AMBER 5 · TEAL 6 — draw for the win', colour: '#f59e0b' },
      aim: { aimY: -0.45, weight: 0.42, spin: 1, shotType: 'draw' },
      ...staged(),
      countingIds: [m.stones[0].id, m.stones[1].id],
      particles: [],
    };
  }
  if (name === 'aim') {
    // End 3 aiming: the full sheet fills the frame width, the prediction
    // line bends with the curl to a landing ring on the button, the ghost
    // lane shows where the previous guard travelled, house cam is small.
    const m = base(3, 0, [[0, 2], [2, 0]], [3, 4]);
    m.phase = 'aim';
    place(m, 1, 0.58, 0.58, 0.9);    // teal counter, clear of the button
    place(m, 0, -0.72, -0.78, 2.2);  // amber counter
    place(m, 1, -2.9, 0.5, -1.4);    // teal guard
    place(m, 0, 1.02, -0.68, -0.6);  // amber back house
    place(m, 1, -1.25, 1.08, 1.7);   // teal top house
    place(m, 0, -3.5, -0.95, 0.2);   // amber guard (ghost lane ends here)
    m.commentary = ['Amber to throw with hammer in hand.', 'In-turn draw, bending onto the button.'];
    return {
      match: m, delivered: null, sweeping: false,
      camera: { cx: -9.15, cy: 0, scale: 38 },
      trail: [],
      replayTrail: curvedTrail(-19.8, 0.55, -3.5, -0.95, 0.85),
      banner: { title: 'AMBER TO THROW — DRAW', sub: 'In-turn · weight 41% · ghost lane: last guard', colour: '#f59e0b' },
      aim: { aimY: -0.62, weight: 0.41, spin: 1, shotType: 'draw' },
      ...staged(),
      countingIds: [m.stones[0].id],
      particles: [],
    };
  }
  if (name === 'sweep') {
    // End 5 takeout close-up, a heartbeat after contact: the amber stone
    // has driven through, the teal shot stone is flying out of the house,
    // impact ring and ice spray mark where granite met granite.
    const m = base(5, 1, [[0, 2], [2, 0], [0, 1], [1, 0]], [5, 4]);
    m.phase = 'sliding';
    const struck = place(m, 1, 1.05, -0.55, 0.5); // teal shot stone, on its way out
    struck.vx = 2.6; struck.vy = -0.7; struck.moving = true;
    place(m, 0, 1.05, 0.85, 2.0);
    place(m, 1, -0.95, 1.05, -2.4);
    place(m, 0, -2.8, -0.55, 1.1);   // amber guard
    place(m, 1, 1.45, -0.95, -0.9);
    const delivered = place(m, 0, -1.72, 0.02, 2.9);
    delivered.vx = 3.4; delivered.vy = 0.05; delivered.moving = true; delivered.delivered = true;
    m.commentary = ['Takeout weight — sweep it straight onto the nose!',
      'Teal sat shot. Amber is removing it.'];
    const particles = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      particles.push({
        x: 0.08 + Math.cos(a) * (0.14 + (i % 5) * 0.09),
        y: -0.14 + Math.sin(a) * (0.14 + (i % 4) * 0.08),
        life: 0.95, size: 4, colour: i % 3 ? '#ffd166' : '#ffffff',
      });
    }
    return {
      match: m, delivered, sweeping: true,
      camera: { cx: -0.25, cy: 0.1, scale: 104 },
      trail: curvedTrail(-8.5, -0.4, -1.72, 0.02, -0.3),
      banner: { title: 'TAKEOUT!', sub: 'Shot stone removed — hammer TEAL', colour: '#14b8a6' },
      aim: { aimY: -0.1, weight: 0.78, spin: 1, shotType: 'takeout' },
      ...staged(),
      countingIds: [],
      impact: { x: 0.08, y: -0.14, age: 0.22 },
      particles,
    };
  }
  if (name === 'season') {
    // End 5 at the Aurora Dome, Amber up 4-3 with hammer, a draw sliding
    // between the guards — and the season tour map open: six venue stops
    // with mini sheets and ice bars, two beaten, Aurora next, three
    // locked, seven medals earned under the map.
    const m = base(5, 0, [[0, 2], [2, 0], [0, 1], [2, 0]], [6, 7]);
    m.phase = 'sliding';
    place(m, 1, 0.22, -0.3, 0.7);    // teal counter
    place(m, 0, -0.62, 0.55, 1.9);   // amber counter
    place(m, 0, 0.95, 0.72, 2.6);    // amber back house
    place(m, 1, -1.15, -1.05, -0.4); // teal top house
    place(m, 0, -2.75, 1.05, 0.3);   // amber corner guard
    place(m, 1, -2.95, -0.95, -2.2); // teal centre guard
    const delivered = place(m, 0, -4.7, 0.12, 2.4);
    delivered.vx = 2.6; delivered.vy = -0.08; delivered.moving = true; delivered.delivered = true;
    m.commentary = ['Season tour stop 3: Aurora Dome, big-curl ice.',
      'Beat Ingrid Sol here to unlock Foundry Hall.'];
    return {
      match: m, delivered, sweeping: true,
      camera: { cx: -1.7, cy: 0, scale: 74 },
      trail: curvedTrail(-11.5, -1.0, -4.7, 0.12, -0.6),
      banner: {
        title: 'SEASON TOUR — AURORA DOME',
        sub: 'Stop 3 of 6 · big-curl ice · vs Ingrid Sol',
        colour: '#a78bfa',
      },
      aim: { aimY: -0.45, weight: 0.42, spin: 1, shotType: 'draw' },
      ...staged(),
      season: true,
      countingIds: [m.stones[0].id],
      particles: [],
    };
  }
  // drills: end 4, 3-3, hammer TEAL in the bug — and the called-shot
  // drill board open on the FREEZE drill. The real freeze set-up is on
  // the ice (teal counter to freeze onto, guards both colours), star
  // target rings mark the freeze spot, the prediction line bends toward
  // it, and the ghost replay of the last throw (★★, 0.21 m gap) is
  // mid-lane as a translucent stone on its dashed ghost lane.
  const freeze = CALLED_SHOT_DRILLS[3];
  const m = base(4, 1, [[1, 2], [2, 0], [0, 1]], [2, 2]);
  m.phase = 'aim';
  const placed = freeze.setup.map((s, i) => place(m, s.team, s.x, s.y, [0.8, 2.4, -1.6, 0.4][i]));
  m.commentary = ['Called shot: freeze onto the teal counter.', 'Last throw earned two stars.'];
  const progress = stagedDrillProgress();
  return {
    match: m, delivered: null, sweeping: false,
    camera: { cx: -2.1, cy: 0, scale: 72 },
    trail: [],
    replayTrail: [],
    banner: {
      title: 'CALLED SHOT — FREEZE ★★',
      sub: 'Ghost replay: last throw · retry for ★★★',
      colour: '#ffd166',
    },
    aim: { aimY: freeze.aim.aimY, weight: 0.4, spin: freeze.aim.spin, shotType: 'draw' },
    countingIds: [placed[0].id],
    particles: [],
    ...staged(),
    drill: {
      progress,
      session: {
        index: 3, attempts: 1, awaiting: false,
        setupIds: placed.map((s) => s.id),
        lastResult: {
          stars: 2, headline: '★★ FREEZE',
          detail: '0.21 m gap to their counter, counter unmoved.',
        },
      },
    },
    ghost: {
      label: 'FREEZE',
      progress: 0.62,
      stones: [{
        id: 9998, team: 0, x: -4.6, y: -0.75, angle: 1.9, out: false, delivered: true,
      }],
      path: curvedTrail(-8.6, -0.35, -4.6, -0.75, -0.18),
    },
  };
}
