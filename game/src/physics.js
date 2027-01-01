// physics.js — pure curling physics, no DOM. Shared by the game, the AI
// shot search, the aim prediction line and the headless QA bot.
//
// World coordinates are metres on the sheet, seen from above:
//   x runs down the sheet: hack (delivery) at x = -20, tee/button at x = 0,
//   back line at x = +1.83. y is across the sheet, centre line y = 0.
// A stone is { id, team, x, y, vx, vy, spin, angle, moving, out }.
// spin is +1 (in-turn, curls toward +y) or -1 (out-turn, curls toward -y).

export const SHEET = {
  hackX: -20,          // delivery hack
  hogX: -6.4,          // far hog line
  teeX: 0,             // button centre
  backX: 1.83,         // back line (tangent to the house)
  halfWidth: 2.375,    // sidelines
  houseR: 1.83,        // 12-foot ring radius
  stoneR: 0.19,        // a touch oversize so stones read on screen
};

export const ICE = {
  friction: 1.0,       // m/s^2 of deceleration on pebbled ice
  curl: 0.17,          // lateral curl strength from rotation
  restitution: 0.92,   // stone-on-stone bounciness
  sweepFriction: 0.74, // sweeping melts the pebble: friction multiplier
  sweepCurl: 0.25,     // sweeping also straightens the line
  stopSpeed: 0.035,    // below this a stone is at rest
};

/** The neutral club ice drills and QA are calibrated on. */
export const BASELINE_ICE = { ...ICE };

/**
 * Apply a venue's ice profile (season.js): fast championship ice really
 * does carry a draw further and bend it more, heavy hall ice really does
 * kill weight early. Only friction/curl/sweep response change — the
 * rules geometry never does. Pass null to restore baseline ice.
 */
export function setIceProfile(profile) {
  const src = profile ?? BASELINE_ICE;
  for (const key of ['friction', 'curl', 'sweepFriction', 'sweepCurl']) {
    if (Number.isFinite(src[key])) ICE[key] = src[key];
  }
  return { ...ICE };
}

let nextId = 1;
export function makeStone(team, x, y, spin = 1) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin, angle: spin * 0.6, moving: false, out: false,
    swept: false, touched: false,
  };
}

/** Speed a draw to the button needs, and friends — the weight scale. */
export function speedForStopDistance(dist) {
  return Math.sqrt(2 * ICE.friction * Math.max(0, dist));
}
export const DRAW_SPEED = speedForStopDistance(SHEET.teeX - SHEET.hackX); // ~6.32

/** Weight dial 0..1 -> release speed. 0.40 is a button draw. */
export function weightToSpeed(w) { return 4.1 + w * 5.6; }
export function speedToWeight(v) { return (v - 4.1) / 5.6; }

/**
 * Advance every stone by dt seconds. `sweeping` applies to the delivered
 * stone only (the one with `delivered: true`). Returns collision events
 * [{ a, b, impact }] so the caller can play clacks and spawn sparkle.
 */
export function stepStones(stones, dt, sweeping = false) {
  const events = [];
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s.delivered;
    s.swept = !!swept;
    // Curl: rotation bites harder as the stone slows — the classic late bend.
    const curlAccel = s.spin * ICE.curl * (1.7 / (speed + 1.15)) * (swept ? ICE.sweepCurl : 1);
    // Lateral direction is perpendicular to travel.
    const px = -s.vy / speed, py = s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    // Friction opposes travel.
    const decel = ICE.friction * (swept ? ICE.sweepFriction : 1);
    const ns = Math.max(0, speed - decel * dt);
    const k = speed > 0 ? ns / speed : 0;
    s.vx *= k; s.vy *= k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    // Handle rotation you can see: turns with spin, faster when sliding fast.
    s.angle += s.spin * dt * (0.55 + speed * 0.16);
    if (ns < ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  // Stone-on-stone: equal masses, elastic impulse along the line of centres.
  const live = stones.filter((s) => !s.out);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = SHEET.stoneR * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      // Separate the overlap so stones never interpenetrate.
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        const impulse = -(1 + ICE.restitution) / 2 * along;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = Math.hypot(a.vx, a.vy) >= ICE.stopSpeed;
        b.moving = Math.hypot(b.vx, b.vy) >= ICE.stopSpeed;
        // A struck stone picks up a whisper of rotation from the hit.
        b.spin = b.spin || a.spin;
        a.touched = b.touched = true;
        events.push({ a, b, impact: -along, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}

/**
 * Rules cleanup after a shot settles (also applied live for stones that
 * leave play): over the back line, touching a sideline, or a delivered
 * stone that never crossed the hog line and touched nothing is removed.
 * Returns the stones removed by this call.
 */
export function applyOutOfPlay(stones, deliveredId = null) {
  const removed = [];
  for (const s of stones) {
    if (s.out || s.moving) continue;
    const overBack = s.x - SHEET.stoneR > SHEET.backX;
    const onSide = Math.abs(s.y) + SHEET.stoneR >= SHEET.halfWidth;
    const hogged = s.id === deliveredId && !s.touched && s.x + SHEET.stoneR < SHEET.hogX;
    if (overBack || onSide || hogged) { s.out = true; removed.push(s); }
  }
  return removed;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}
export function inHouse(s) {
  return !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}
/** In the free-guard zone: between hog line and tee, outside the house. */
export function inFreeGuardZone(s) {
  return !s.out && s.x > SHEET.hogX && s.x < SHEET.teeX && !inHouse(s)
    && Math.abs(s.y) < SHEET.houseR;
}

/**
 * Score a finished end. The team with shot stone scores one for every
 * stone closer to the button than the opponent's best. Blank end: 0-0.
 * Returns { team: 0|1|null, points, counting: [stoneIds] }.
 */
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse)
    .map((s) => ({ s, d: distToButton(s) }))
    .sort((p, q) => p.d - q.d);
  if (inPlay.length === 0) return { team: null, points: 0, counting: [] };
  const team = inPlay[0].s.team;
  const counting = [];
  for (const { s } of inPlay) {
    if (s.team !== team) break;
    counting.push(s.id);
  }
  return { team, points: counting.length, counting };
}

/** Who holds shot stone right now, and how many are counting. */
export function shotStone(stones) {
  const r = scoreEnd(stones);
  return { team: r.team, count: r.points, id: r.counting[0] ?? null };
}

/**
 * Headless simulation of one delivery on a cloned stone set — the workhorse
 * for the aim line, the AI search and the QA bot. `shot` is
 * { team, aimY, speed, spin, sweepFrom, sweepTo } where aimY is the lateral
 * offset of the release line at the hack (the stone starts at y = aimY*0.12
 * travelling toward aimY at the tee), and sweepFrom/sweepTo optionally sweep
 * while the delivered stone's x is inside that window.
 * Returns { stones, delivered, path, collisions, seconds }.
 */
export function simulateShot(stones, shot, recordPath = false) {
  const clones = stones.filter((s) => !s.out).map((s) => ({ ...s, vx: 0, vy: 0, moving: false, delivered: false }));
  const delivered = makeStone(shot.team, SHEET.hackX, (shot.aimY ?? 0) * 0.12, shot.spin ?? 1);
  delivered.delivered = true;
  const dx = SHEET.teeX - SHEET.hackX;
  const dy = (shot.aimY ?? 0) - delivered.y;
  const len = Math.hypot(dx, dy);
  delivered.vx = shot.speed * dx / len;
  delivered.vy = shot.speed * dy / len;
  delivered.moving = true;
  clones.push(delivered);
  const path = recordPath ? [{ x: delivered.x, y: delivered.y }] : null;
  const dt = 1 / 240;
  let collisions = 0, t = 0, swept = false;
  while (anyMoving(clones) && t < 30) {
    const sweeping = shot.sweepFrom !== undefined
      && delivered.x >= shot.sweepFrom && delivered.x <= (shot.sweepTo ?? 99);
    if (sweeping) swept = true;
    const ev = stepStones(clones, dt, sweeping);
    collisions += ev.length;
    t += dt;
    if (path && (t * 240) % 6 < 1) path.push({ x: delivered.x, y: delivered.y });
    // Stones that leave play mid-slide stop mattering.
    for (const s of clones) {
      if (!s.out && (s.x - SHEET.stoneR > SHEET.backX + 1.2 || Math.abs(s.y) > SHEET.halfWidth + 0.6)) {
        s.out = true; s.moving = false;
      }
    }
  }
  applyOutOfPlay(clones, delivered.id);
  return { stones: clones, delivered, path, collisions, seconds: t, swept };
}

/** Expected sideways curl of a draw-weight stone — used to aim off. */
export function expectedCurl(speed = speedForStopDistance(SHEET.teeX - SHEET.hackX), spin = 1) {
  const r = simulateShot([], { team: 0, aimY: 0, speed, spin });
  return r.delivered.y;
}
