// main.js — HURRY HARD! game loop and match orchestration: aiming with a
// live curl prediction, delivery, sweeping, AI turns, end scoring and the
// broadcast camera that pushes in from the full sheet to the house.
import {
  SHEET, makeStone, stepStones, anyMoving, applyOutOfPlay, simulateShot,
  weightToSpeed, speedToWeight, speedForStopDistance, scoreEnd, shotStone,
} from './physics.js';
import {
  TEAMS, newMatch, currentTeam, stonesLeft, isHumanTurn, guardSnapshot,
  enforceFreeGuard, finishEnd, say, totalScore,
} from './state.js';
import { chooseShot } from './ai.js';
import { drawFrame, screenToWorld, W, H } from './render.js';
import { attachInput } from './input.js';
import { buildShot } from './shots.js';
import { mulberry32 } from './random.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const rng = mulberry32(Number(params.get('seed') ?? 20261229));

let match = newMatch('ai', 1);
let aim = { aimY: -0.6, weight: 0.41, spin: 1, shotType: 'draw' };
let camera = { cx: -8.7, cy: 0, scale: 35 };
let delivered = null;
let sweepHeld = false;
let aiPlan = null;
let trail = [];
let replayTrail = [];
let particles = [];
let banner = null;
let bannerTimer = 0;
let aiTimer = 0;
let endTimer = 0;
let guardSnap = null;
let predictedPath = null;
let predictionDirty = true;
let time = 0;
let shoutCooldown = 0;
const frozenShot = params.get('shot');

const AIM_CAM = { cx: -8.7, cy: 0, scale: 35 };
const HOUSE_CAM = { cx: -0.45, cy: 0, scale: 94 };

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

// ------------------------------------------------------------ shot presets
function applyShotPreset(type) {
  aim.shotType = type;
  const team = currentTeam(match) ?? 0;
  const opp = match.stones.filter((s) => !s.out && s.team !== team);
  if (type === 'draw') {
    aim.weight = speedToWeight(speedForStopDistance(20));
    aim.aimY = -aim.spin * 0.6;
  } else if (type === 'guard') {
    aim.weight = speedToWeight(speedForStopDistance(16.9));
    aim.aimY = -aim.spin * 0.15;
  } else if (type === 'takeout') {
    const target = opp.filter((s) => Math.hypot(s.x, s.y) < 2.1)
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
    aim.weight = speedToWeight(8.3);
    aim.aimY = target ? target.y - aim.spin * 0.16 : -aim.spin * 0.16;
  } else if (type === 'peel') {
    const target = opp.filter((s) => s.x > SHEET.hogX && s.x < -0.4)
      .sort((a, b) => Math.abs(a.y) - Math.abs(b.y))[0];
    aim.weight = speedToWeight(8.9);
    aim.aimY = target ? target.y - aim.spin * 0.12 : -aim.spin * 0.12;
  }
  predictionDirty = true;
}

function refreshPrediction() {
  if (match.phase !== 'aim') { predictedPath = null; return; }
  const team = currentTeam(match) ?? 0;
  const sim = simulateShot(match.stones, {
    team, aimY: aim.aimY, speed: weightToSpeed(aim.weight), spin: aim.spin,
  }, true);
  predictedPath = sim.path;
  predictionDirty = false;
}

// ------------------------------------------------------------ delivery
function releaseStone(shot) {
  const team = currentTeam(match);
  if (team === null || match.phase !== 'aim') return;
  guardSnap = guardSnapshot(match);
  const stone = makeStone(team, SHEET.hackX, shot.aimY * 0.12, shot.spin);
  stone.delivered = true;
  const dx = SHEET.teeX - SHEET.hackX, dy = shot.aimY - stone.y;
  const len = Math.hypot(dx, dy);
  stone.vx = shot.speed * dx / len;
  stone.vy = shot.speed * dy / len;
  stone.moving = true;
  for (const s of match.stones) s.delivered = false;
  match.stones.push(stone);
  delivered = stone;
  match.thrown[team]++;
  match.phase = 'sliding';
  trail = [{ x: stone.x, y: stone.y }];
  banner = null;
  audio.releaseWhoosh();
  statusEl.textContent = `${TEAMS[team].name} delivers a ${shot.kind ?? aim.shotType}.`;
}

function describeResult() {
  const shot = shotStone(match.stones);
  if (delivered.out) return 'Stone out of play.';
  if (shot.team === null) return 'House is empty.';
  return `${TEAMS[shot.team].name} counts ${shot.count}.`;
}

function settleShot() {
  const removed = applyOutOfPlay(match.stones, delivered.id);
  const fgzNote = enforceFreeGuard(match, guardSnap, delivered.id);
  guardSnap = null;
  audio.setRumble(0); audio.setSweeping(false);
  replayTrail = trail;
  const team = delivered.team;
  if (fgzNote) say(match, fgzNote);
  else if (removed.some((s) => s.id === delivered.id)) {
    say(match, `${TEAMS[team].name} stone removed — hogged or through the house.`);
  } else {
    say(match, `${TEAMS[team].name} ${aiPlan?.label ?? aim.shotType} settles. ${describeResult()}`);
  }
  aiPlan = null;
  const total = match.thrown[0] + match.thrown[1];
  if (total >= 16) {
    match.phase = 'endDone';
    endTimer = 3.6;
    const result = scoreEnd(match.stones);
    banner = result.team === null
      ? { title: `END ${match.end} BLANKED`, sub: `Hammer stays with ${TEAMS[match.hammer].name}`, colour: '#14b8a6' }
      : {
          title: `${TEAMS[result.team].name} SCORES ${result.points}`,
          sub: `Hammer passes to ${TEAMS[1 - result.team].name}`,
          colour: TEAMS[result.team].colour,
        };
    bannerTimer = 3.6;
    if (result.points >= 2) audio.crowdCheer(result.points >= 3);
  } else {
    match.phase = 'aim';
    applyShotPreset('draw');
    maybeStartAiTurn();
  }
  predictionDirty = true;
}

function closeEnd() {
  const { summary } = finishEnd(match);
  say(match, summary);
  trail = []; replayTrail = []; delivered = null;
  if (match.phase === 'matchDone') {
    banner = {
      title: `${TEAMS[match.winner].name} WINS ${totalScore(match, match.winner)}—${totalScore(match, 1 - match.winner)}`,
      sub: 'Eight ends of guards, takeouts and hammer pressure. New match?',
      colour: TEAMS[match.winner].colour,
    };
    bannerTimer = 999;
    audio.crowdCheer(true);
  } else {
    banner = {
      title: `END ${match.end}`,
      sub: `${TEAMS[match.hammer].name} holds the hammer · ${TEAMS[1 - match.hammer].name} throws first`,
      colour: TEAMS[match.hammer].colour,
    };
    bannerTimer = 2.4;
    applyShotPreset('draw');
    maybeStartAiTurn();
  }
  predictionDirty = true;
}

function maybeStartAiTurn() {
  if (match.phase === 'aim' && !isHumanTurn(match)) aiTimer = 1.15;
}

function takeAiTurn() {
  const team = currentTeam(match);
  aiPlan = chooseShot(match.stones, team, match.difficulty,
    stonesLeft(match, team), match.hammer === team, rng);
  aim = {
    aimY: aiPlan.aimY, weight: speedToWeight(aiPlan.speed),
    spin: aiPlan.spin, shotType: aiPlan.kind === 'hit-and-roll' || aiPlan.kind === 'freeze'
      ? 'takeout' : aiPlan.kind,
  };
  say(match, `${TEAMS[team].name} skip calls: ${aiPlan.label}.`);
  predictionDirty = true;
  aiTimer = -0.85; // negative counts down to the actual release
}

// ------------------------------------------------------------ simulation tick
function sweepingNow() {
  if (match.phase !== 'sliding' || !delivered) return false;
  if (frozenShot) return sweepHeld;
  const humanStone = match.mode === '2p' || delivered.team === 0;
  if (humanStone) return sweepHeld;
  // AI sweepers work a draw-weight stone that is dying short of the house.
  return !!(aiPlan?.sweep && delivered.x > -11 && delivered.x < -0.4
    && Math.hypot(delivered.vx, delivered.vy) < 3.1);
}

function update(dt) {
  time += dt;
  shoutCooldown = Math.max(0, shoutCooldown - dt);
  if (bannerTimer > 0 && bannerTimer < 900) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) banner = null;
  }
  for (const p of particles) {
    p.x += (p.vx ?? 0) * dt; p.y += (p.vy ?? 0) * dt;
    p.life -= dt * 1.6;
  }
  particles = particles.filter((p) => p.life > 0);
  if (frozenShot) return;

  if (match.phase === 'aim' && !isHumanTurn(match)) {
    if (aiTimer > 0) { aiTimer -= dt; if (aiTimer <= 0) takeAiTurn(); }
    else if (aiTimer < 0) {
      aiTimer += dt;
      if (aiTimer >= 0) releaseStone({ aimY: aiPlan.aimY, speed: aiPlan.speed, spin: aiPlan.spin, kind: aiPlan.kind });
    }
  }
  if (match.phase === 'endDone') {
    endTimer -= dt;
    if (endTimer <= 0) closeEnd();
  }
  if (match.phase === 'sliding') {
    const sweeping = sweepingNow();
    if (sweeping && shoutCooldown === 0) { audio.hurryHard(0.7); shoutCooldown = 2.6; }
    audio.setSweeping(sweeping);
    // Fixed-step physics at 240 Hz, game time slightly brisk.
    let remaining = dt * 1.22;
    const step = 1 / 240;
    while (remaining > 0) {
      const h = Math.min(step, remaining);
      const events = stepStones(match.stones, h, sweeping);
      for (const ev of events) {
        audio.clack(ev.impact);
        for (let i = 0; i < 12; i++) {
          const a = rng() * Math.PI * 2, sp = 0.4 + rng() * 1.1;
          particles.push({
            x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0.55 + rng() * 0.4, size: 2 + rng() * 2.4,
            colour: rng() > 0.4 ? '#ffffff' : '#ffd166',
          });
        }
      }
      remaining -= h;
      if (!anyMoving(match.stones)) break;
    }
    if (delivered && !delivered.out) {
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(delivered.x - last.x, delivered.y - last.y) > 0.14) {
        trail.push({ x: delivered.x, y: delivered.y });
      }
      audio.setRumble(Math.hypot(delivered.vx, delivered.vy));
    }
    // Stones that leave play mid-slide are lifted off.
    for (const s of match.stones) {
      if (!s.out && s.moving && (s.x - SHEET.stoneR > SHEET.backX + 0.9
        || Math.abs(s.y) > SHEET.halfWidth + 0.5)) {
        s.out = true; s.moving = false;
      }
    }
    if (!anyMoving(match.stones)) settleShot();
  }

  // Broadcast camera: full sheet to aim, push in as the stone travels.
  let target = AIM_CAM;
  if (match.phase === 'sliding' && delivered) {
    const t = Math.min(1, Math.max(0, (delivered.x + 15) / 13));
    const ease = t * t * (3 - 2 * t);
    target = {
      cx: AIM_CAM.cx + (HOUSE_CAM.cx - AIM_CAM.cx) * ease,
      cy: 0,
      scale: AIM_CAM.scale + (HOUSE_CAM.scale - AIM_CAM.scale) * ease,
    };
  } else if (match.phase === 'endDone' || match.phase === 'matchDone') {
    target = HOUSE_CAM;
  }
  const k = 1 - Math.exp(-dt * 2.6);
  camera.cx += (target.cx - camera.cx) * k;
  camera.cy += (target.cy - camera.cy) * k;
  camera.scale += (target.scale - camera.scale) * k;
  if (predictionDirty) refreshPrediction();
}

function shotInfo() {
  const m = match;
  const shot = shotStone(m.stones);
  const countingText = shot.team === null ? 'House empty — first counter takes shot.'
    : `${TEAMS[shot.team].name} counts ${shot.count} · hammer ${TEAMS[m.hammer].name}`;
  if (m.phase === 'matchDone') {
    return { headline: `${TEAMS[m.winner].name} WINS THE MATCH`, detail: countingText };
  }
  if (m.phase === 'endDone') return { headline: `END ${m.end} COMPLETE`, detail: countingText };
  const team = currentTeam(m) ?? 0;
  if (m.phase === 'sliding') {
    const speed = delivered ? Math.hypot(delivered.vx, delivered.vy) : 0;
    return {
      headline: `${TEAMS[delivered?.team ?? team].name} STONE SLIDING`,
      detail: `${speed.toFixed(1)} m/s · ${sweepingNow() ? 'sweepers on it!' : countingText}`,
    };
  }
  const last = m.thrown[0] + m.thrown[1] === 15;
  return {
    headline: `${TEAMS[team].name} TO THROW${last ? ' — LAST STONE' : ''}`,
    detail: countingText,
  };
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
  frame.last = now;
  update(dt);
  drawFrame(ctx, {
    match, aim: { ...aim, speed: weightToSpeed(aim.weight) },
    camera, delivered, sweeping: sweepingNow(),
    trail, replayTrail, particles, banner, time,
    humanTurn: isHumanTurn(match),
    predictedPath,
    countingIds: scoreEnd(match.stones).counting,
    shotInfo: shotInfo(),
  });
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------ input wiring
function resetMatch(mode = match.mode, difficulty = match.difficulty) {
  match = newMatch(mode, difficulty);
  delivered = null; trail = []; replayTrail = []; particles = [];
  banner = {
    title: 'HURRY HARD!',
    sub: `End 1 of 8 · ${TEAMS[match.hammer].name} holds the hammer`,
    colour: '#f59e0b',
  };
  bannerTimer = 2.6;
  camera = { ...AIM_CAM };
  applyShotPreset('draw');
  maybeStartAiTurn();
  predictionDirty = true;
}

attachInput(canvas, {
  onFirstGesture: () => audio.initAudio(),
  isSliding: () => match.phase === 'sliding',
  onAim: (x, y) => {
    if (match.phase !== 'aim' || !isHumanTurn(match) || frozenShot) return;
    const [, wy] = screenToWorld(camera, x, y);
    aim.aimY = Math.max(-2.3, Math.min(2.3, wy));
    predictionDirty = true;
  },
  onWeight: (w) => { aim.weight = w; predictionDirty = true; },
  onShotType: (type) => { if (isHumanTurn(match)) { applyShotPreset(type); audio.uiClick(); } },
  onTurn: () => {
    aim.spin *= -1;
    aim.aimY *= -1;
    predictionDirty = true;
    audio.uiClick();
  },
  onRelease: () => {
    if (match.phase === 'aim' && isHumanTurn(match) && !frozenShot) {
      releaseStone({ aimY: aim.aimY, speed: weightToSpeed(aim.weight), spin: aim.spin, kind: aim.shotType });
    }
  },
  onSweep: (on) => { sweepHeld = on; },
  onMode: (mode) => { resetMatch(mode); audio.uiClick(); },
  onDifficulty: () => { resetMatch(match.mode, (match.difficulty + 1) % 3); audio.uiClick(); },
  onNewMatch: () => { resetMatch(); audio.uiClick(); },
  onKey: (key) => {
    if (key === 'm') { audio.setMuted(!audio.isMuted()); return; }
    if (key === 'r') { resetMatch(); return; }
    if (match.phase !== 'aim' || !isHumanTurn(match)) return;
    if (key === 'a') aim.aimY = Math.max(-2.3, aim.aimY - 0.06);
    else if (key === 'd') aim.aimY = Math.min(2.3, aim.aimY + 0.06);
    else if (key === 'w') aim.weight = Math.min(1, aim.weight + 0.02);
    else if (key === 's') aim.weight = Math.max(0, aim.weight - 0.02);
    else if (key === 'q' || key === 'e') { aim.spin *= -1; aim.aimY *= -1; }
    else if (key === '1') applyShotPreset('draw');
    else if (key === '2') applyShotPreset('guard');
    else if (key === '3') applyShotPreset('takeout');
    else if (key === '4') applyShotPreset('peel');
    else return;
    predictionDirty = true;
  },
});

// ------------------------------------------------------------ boot
if (frozenShot) {
  const shot = buildShot(frozenShot);
  match = shot.match;
  aim = shot.aim;
  camera = shot.camera;
  delivered = shot.delivered;
  sweepHeld = shot.sweeping;
  trail = shot.trail;
  banner = shot.banner;
  bannerTimer = 999;
  particles = shot.particles;
  refreshPrediction();
} else {
  resetMatch('ai', 1);
}
requestAnimationFrame(frame);
