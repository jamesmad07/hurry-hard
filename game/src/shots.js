// shots.js — deterministic screenshot states (?shot=cover|aim|sweep|score).
// Each is a real game position built from the same state the game plays
// with: cover is the last stone of end 8 sliding between the guards with
// the sweepers on it; aim shows the full sheet and the curling prediction
// line; sweep catches a takeout at contact; score shows the end counted
// and the hammer changing hands.
import { makeStone } from './physics.js';
import { newMatch } from './state.js';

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
  return m;
}

export function buildShot(name) {
  if (name === 'cover') {
    // End 8, TEAL leads 6-5, AMBER has hammer and the last stone of the
    // match, sliding between two guards with the sweepers hurrying hard.
    const m = base(8, 0, [[0, 2], [2, 0], [0, 1], [1, 0], [0, 2], [2, 0], [0, 1]], [7, 8]);
    m.phase = 'sliding';
    place(m, 1, 0.18, 0.22, 0.7);    // teal shot stone on the button
    place(m, 1, -0.52, -0.68, -0.4); // teal second counter
    place(m, 0, 0.72, -0.35, 1.9);   // amber counter, back of house
    place(m, 0, -0.95, 0.85, 2.6);   // amber top house
    place(m, 1, 1.15, 0.75, -1.8);   // teal back house
    place(m, 0, -2.75, 0.95, 0.3);   // amber corner guard
    place(m, 1, -3.15, -0.55, -2.2); // teal centre guard
    place(m, 1, -1.9, 1.45, 1.2);    // teal wide guard
    const delivered = place(m, 0, -2.35, 0.18, 2.4);
    delivered.vx = 2.35; delivered.vy = -0.12; delivered.moving = true; delivered.delivered = true;
    m.commentary = ['Last stone of the match — draw it between the guards!',
      'Teal counts two. Amber needs two to win, one to tie.'];
    return {
      match: m, delivered, sweeping: true,
      camera: { cx: -0.62, cy: 0, scale: 92 },
      trail: curvedTrail(-9.5, -0.85, -2.35, 0.18, -0.55),
      banner: { title: 'LAST STONE — END 8', sub: 'AMBER 5 · TEAL 6 — draw for the win', colour: '#f59e0b' },
      aim: { aimY: -0.45, weight: 0.42, spin: 1, shotType: 'draw' },
      countingIds: [m.stones[0].id, m.stones[1].id],
      particles: [],
    };
  }
  if (name === 'aim') {
    // End 3 aiming: full sheet, prediction line bending with the curl,
    // house cam in the corner, weight called at draw.
    const m = base(3, 0, [[0, 2], [2, 0]], [3, 4]);
    m.phase = 'aim';
    place(m, 1, 0.3, 0.35, 0.9);
    place(m, 0, -0.65, -0.5, 2.2);
    place(m, 1, -2.9, 0.5, -1.4);
    place(m, 0, 0.95, 0.8, -0.6);
    place(m, 1, -1.15, 1.0, 1.7);
    place(m, 0, -3.4, -0.9, 0.2);
    m.commentary = ['Amber to throw with hammer in hand.', 'In-turn draw, bending left to right.'];
    return {
      match: m, delivered: null, sweeping: false,
      camera: { cx: -8.7, cy: 0, scale: 35 },
      trail: [], banner: null,
      aim: { aimY: -0.62, weight: 0.41, spin: 1, shotType: 'draw' },
      countingIds: [m.stones[0].id],
      particles: [],
    };
  }
  if (name === 'sweep') {
    // End 5 takeout at the instant of contact, sweepers driving it in.
    const m = base(5, 1, [[0, 2], [2, 0], [0, 1], [1, 0]], [5, 4]);
    m.phase = 'sliding';
    place(m, 1, 0.12, 0.1, 0.5);     // teal shot stone about to be removed
    place(m, 0, 0.85, -0.72, 2.0);
    place(m, 1, -0.8, 0.9, -2.4);
    place(m, 0, -2.8, -0.45, 1.1);   // amber guard
    place(m, 1, 1.25, 0.55, -0.9);
    const delivered = place(m, 0, -0.34, 0.02, 2.9);
    delivered.vx = 3.4; delivered.vy = 0.05; delivered.moving = true; delivered.delivered = true;
    m.commentary = ['Takeout weight — sweep it straight onto the nose!',
      'Teal sits shot. Amber is removing it.'];
    const particles = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      particles.push({
        x: -0.12 + Math.cos(a) * (0.12 + (i % 5) * 0.07),
        y: 0.06 + Math.sin(a) * (0.12 + (i % 4) * 0.06),
        life: 0.95, size: 3.6, colour: i % 3 ? '#f59e0b' : '#14b8a6',
      });
    }
    return {
      match: m, delivered, sweeping: true,
      camera: { cx: -0.52, cy: 0, scale: 88 },
      trail: curvedTrail(-8.5, -0.35, -0.34, 0.02, -0.3),
      banner: { title: 'TAKEOUT!', sub: 'Granite on granite — shot stone removed', colour: '#14b8a6' },
      aim: { aimY: -0.1, weight: 0.78, spin: 1, shotType: 'takeout' },
      countingIds: [m.stones[0].id],
      particles,
    };
  }
  // score: end 4 counted, amber takes 3, hammer passes to teal.
  const m = base(4, 1, [[0, 2], [2, 0], [0, 1], [3, 0]], [8, 8]);
  m.phase = 'endDone';
  const a = place(m, 0, 0.15, 0.1, 0.8);
  const b = place(m, 0, -0.55, 0.62, 2.4);
  const c = place(m, 0, 0.7, -0.55, -1.6);
  place(m, 1, 1.3, 0.45, 1.9);
  place(m, 1, -1.35, -0.8, -0.5);
  place(m, 1, -2.9, 0.4, 2.8);
  place(m, 0, -3.3, -1.0, 0.4);
  m.commentary = ['Amber scores 3 in end 4.', 'Hammer passes to Teal for end 5.'];
  return {
    match: m, delivered: null, sweeping: false,
    camera: { cx: -0.38, cy: 0, scale: 94 },
    trail: curvedTrail(-7.5, 0.7, 0.15, 0.1, 0.4),
    banner: { title: 'AMBER SCORES 3', sub: 'Hammer passes to TEAL — end 5 next', colour: '#f59e0b' },
    aim: { aimY: 0, weight: 0.41, spin: 1, shotType: 'draw' },
    countingIds: [a.id, b.id, c.id],
    particles: [],
  };
}
