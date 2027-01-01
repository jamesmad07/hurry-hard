// main.js — HURRY HARD! game loop and match orchestration: aiming with a
// live curl prediction, delivery, sweeping, AI turns, end scoring, the
// broadcast camera that pushes in from the full sheet to the house (and
// pulls back to the full sheet for ghost replay), the season tour (six
// venues whose ice really changes friction and curl, season.js), the
// rival skip ladder (six named AI skips defending those venues), twelve
// achievements earned from settled positions (achievements.js), shot
// telemetry after every delivery, the called-shot drill board and ghost
// replay of the last delivery over the live sheet.
import {
  SHEET, makeStone, stepStones, anyMoving, applyOutOfPlay, simulateShot,
  weightToSpeed, speedToWeight, speedForStopDistance, scoreEnd, shotStone,
  setIceProfile, distToButton, inHouse, inFreeGuardZone,
} from './physics.js';
import {
  TEAMS, newMatch, currentTeam, stonesLeft, isHumanTurn, guardSnapshot,
  enforceFreeGuard, finishEnd, say, totalScore, endLabel,
} from './state.js';
import {
  RIVAL_SKIPS, LADDER_TIERS, rivalById, rivalIndex, nextRival, isUnlocked,
  ladderRecord, loadLadderProgress, saveLadderProgress, recordLadderResult,
} from './ladder.js';
import {
  SEASON_VENUES, venueById, venueForRivalIndex, iceReport, shotTelemetry,
} from './season.js';
import {
  ACHIEVEMENTS, loadAchievementProgress, saveAchievementProgress,
  unlockAchievement, shotAchievements, endAchievements,
} from './achievements.js';
import { chooseShot } from './ai.js';
import { drawFrame, screenToWorld, W, H } from './render.js';
import { attachInput } from './input.js';
import { buildShot } from './shots.js';
import {
  CALLED_SHOT_DRILLS, DRILL_MAX_STARS, evaluateDrill, loadDrillProgress,
  saveDrillProgress, recordDrillResult, totalDrillStars, firstUnfinishedDrill,
} from './drills.js';
import { GhostReplay } from './replay.js';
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
let camera = { cx: -9.15, cy: 0, scale: 38 };
let delivered = null;
let sweepHeld = false;
let aiPlan = null;
let trail = [];
let replayTrail = [];
let particles = [];
let impact = null;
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

// Called-shot drills + ghost replay state. Drilling swaps in a set-up
// position on the same sheet (keeping the match's end/score/hammer in the
// top bug) and restores the saved match untouched on exit.
let screen = 'match';            // 'match' | 'drills' | 'ladder' | 'season'
let savedMatch = null;
let drillSession = null;         // { index, attempts, lastResult, awaiting, setupIds }
let drillProgress = loadDrillProgress();
let ladderProgress = loadLadderProgress();
let ladderRecorded = false;      // this match's W/L already written
let achievementProgress = loadAchievementProgress();
let latestAchievement = null;    // most recently earned medal (panel)
let achievementToast = null;     // { def, timer } gold chip on the sheet
let telemetry = null;            // last delivery's measured shot telemetry
let releaseSpeed = 0, sweepSeconds = 0, preShotStone = null;
const ghostReplay = new GhostReplay();
let replayPlayback = null;       // { t } while the ghost is playing
let frozenGhost = null;          // screenshot preset ghost frame

// Full sheet filling the frame width while aiming (crowd trimmed in render).
const AIM_CAM = { cx: -9.15, cy: 0, scale: 38 };
const HOUSE_CAM = { cx: -0.45, cy: 0, scale: 94 };

/** The venue this match is played at; its ice drives the physics. */
function venue() { return venueById(match.venueId); }
function applyVenueIce() { setIceProfile(venue().ice); }

/** Award medals by id; newly earned ones toast and persist. */
function award(ids) {
  for (const id of ids) {
    const def = unlockAchievement(achievementProgress, id);
    if (def) {
      latestAchievement = def;
      achievementToast = { def, timer: 3.4 };
      saveAchievementProgress(achievementProgress);
      statusEl.textContent = `Medal earned: ${def.name}. ${def.how}.`;
    }
  }
}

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
  releaseSpeed = shot.speed;
  sweepSeconds = 0;
  telemetry = null;
  const pre = scoreEnd(match.stones.filter((x) => x.id !== stone.id));
  preShotStone = pre.counting.length
    ? { id: pre.counting[0], team: pre.team } : null;
  trail = [{ x: stone.x, y: stone.y }];
  banner = null;
  replayPlayback = null;
  ghostReplay.begin(
    screen === 'drills' ? CALLED_SHOT_DRILLS[drillSession.index].name : (shot.kind ?? aim.shotType),
    stone.id, time);
  ghostReplay.record(time, match.stones);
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
  audio.stopBeds();
  replayTrail = trail;
  ghostReplay.finish(time, match.stones);
  telemetry = shotTelemetry(trail, releaseSpeed, sweepSeconds);
  if (screen === 'drills' && drillSession) {
    // Grade the called shot from where the stones actually settled.
    const drill = CALLED_SHOT_DRILLS[drillSession.index];
    const result = evaluateDrill(drill, match.stones, delivered.id, drillSession.setupIds);
    drillSession.attempts++;
    drillSession.lastResult = result;
    drillSession.awaiting = true;
    const newBest = recordDrillResult(drillProgress, drill.id, result.stars);
    if (newBest) saveDrillProgress(drillProgress);
    match.phase = 'endDone'; // settled: retry, next, or ghost-replay it
    banner = {
      title: result.headline,
      sub: `${result.detail} · ★ ${totalDrillStars(drillProgress)}/${DRILL_MAX_STARS}`,
      colour: result.stars ? '#ffd166' : '#fca5a5',
    };
    bannerTimer = 999;
    if (totalDrillStars(drillProgress) >= 12) award(['drill-master']);
    if (result.stars === 3) audio.crowdCheer(true);
    else if (result.stars > 0) audio.crowdCheer(false);
    say(match, `${result.headline} — ${result.detail}`);
    statusEl.textContent = `${result.headline}. ${result.detail}`;
    predictionDirty = true;
    return;
  }
  const team = delivered.team;
  // Achievements from the settled position (human deliveries only).
  const settled = scoreEnd(match.stones);
  const struck = preShotStone
    ? match.stones.find((x) => x.id === preShotStone.id) : null;
  award(shotAchievements({
    team,
    deliveredInHouse: inHouse(delivered),
    deliveredDist: distToButton(delivered),
    countingTeam: settled.team,
    countingIds: settled.counting,
    deliveredId: delivered.id,
    guardCount: match.stones.filter(
      (x) => x.team === 0 && inFreeGuardZone(x)).length,
    removedShotStone: !!(preShotStone && preShotStone.team === 1
      && struck?.out && delivered.touched),
    swept: sweepSeconds > 0.25,
  }));
  preShotStone = null;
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
    award(endAchievements({
      scoringTeam: result.team, points: result.points, hammerTeam: match.hammer,
    }));
    banner = result.team === null
      ? {
          title: `${match.end > 8 ? 'EXTRA END' : `END ${match.end}`} BLANKED`,
          sub: `Hammer stays with ${TEAMS[match.hammer].name}`, colour: '#14b8a6',
        }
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
    if (match.winner === 0) {
      award(match.mode === 'ai' && match.rivalId
        ? ['match-winner', 'ladder-climber'] : ['match-winner']);
    }
    // Ladder bookkeeping, once per match: a win beats the rival and
    // unlocks the next skip; a loss leaves them next up for a rematch.
    let sub = 'Eight ends of guards, takeouts and hammer pressure. New match?';
    if (match.mode === 'ai' && match.rivalId && !ladderRecorded) {
      ladderRecorded = true;
      const rival = rivalById(match.rivalId);
      const won = match.winner === 0;
      const { next } = recordLadderResult(ladderProgress, rival.id, won);
      saveLadderProgress(ladderProgress);
      const rec = ladderRecord(ladderProgress);
      sub = won
        ? `You beat ${rival.name} (${rival.style}) · Ladder W ${rec.w}–L ${rec.l} · Next: ${next.rival.name}`
        : `${rival.name} (${rival.style}) holds the ladder · W ${rec.w}–L ${rec.l} · Rematch or drill`;
      say(match, sub);
      statusEl.textContent = sub;
    }
    banner = {
      title: `${TEAMS[match.winner].name} WINS ${totalScore(match, match.winner)}—${totalScore(match, 1 - match.winner)}`,
      sub,
      colour: TEAMS[match.winner].colour,
    };
    bannerTimer = 999;
    audio.crowdCheer(true);
  } else {
    if (match.end > 8) award(['extra-end']);
    banner = {
      title: endLabel(match).replace('/8', ''),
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
  const rival = match.mode === 'ai' && match.rivalId ? rivalById(match.rivalId) : null;
  aiPlan = chooseShot(match.stones, team, match.difficulty,
    stonesLeft(match, team), match.hammer === team, rng, rival);
  aim = {
    aimY: aiPlan.aimY, weight: speedToWeight(aiPlan.speed),
    spin: aiPlan.spin, shotType: aiPlan.kind === 'hit-and-roll' || aiPlan.kind === 'freeze'
      ? 'takeout' : aiPlan.kind,
  };
  say(match, rival ? `${rival.name} calls: ${aiPlan.label}.`
    : `${TEAMS[team].name} skip calls: ${aiPlan.label}.`);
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
  if (frozenShot) { time = 2.0; return; } // deterministic screenshot frame
  time += dt;
  shoutCooldown = Math.max(0, shoutCooldown - dt);
  if (achievementToast) {
    achievementToast.timer -= dt;
    if (achievementToast.timer <= 0) achievementToast = null;
  }
  if (bannerTimer > 0 && bannerTimer < 900) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) banner = null;
  }
  for (const p of particles) {
    p.x += (p.vx ?? 0) * dt; p.y += (p.vy ?? 0) * dt;
    p.life -= dt * 1.6;
  }
  particles = particles.filter((p) => p.life > 0);
  if (impact) {
    impact.age += dt * 2.2;
    if (impact.age >= 1) impact = null;
  }
  // Ghost replay playback runs over the live sheet at a brisk 1.35x and
  // holds the final frame briefly before fading out.
  if (replayPlayback) {
    replayPlayback.t += dt * 1.35;
    if (replayPlayback.t > ghostReplay.duration + 0.7) replayPlayback = null;
  }

  // The ladder board pauses the match behind it: no AI release, no end
  // closing while the player is choosing a rival.
  if (screen === 'match' && match.phase === 'aim' && !isHumanTurn(match)) {
    if (aiTimer > 0) { aiTimer -= dt; if (aiTimer <= 0) takeAiTurn(); }
    else if (aiTimer < 0) {
      aiTimer += dt;
      if (aiTimer >= 0) releaseStone({ aimY: aiPlan.aimY, speed: aiPlan.speed, spin: aiPlan.spin, kind: aiPlan.kind });
    }
  }
  if (match.phase === 'endDone' && screen === 'match') {
    endTimer -= dt;
    if (endTimer <= 0) closeEnd();
  }
  if (match.phase === 'sliding') {
    const sweeping = sweepingNow();
    if (sweeping) sweepSeconds += dt * 1.22;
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
        impact = { x: ev.x, y: ev.y, age: 0 };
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
    ghostReplay.record(time, match.stones);
    if (!anyMoving(match.stones)) settleShot();
  }

  // Broadcast camera: full sheet to aim, push in as the stone travels.
  // Ghost replay pulls back to the full sheet wherever it was started
  // (endDone/matchDone sit in the house close-up, where the ghost would
  // otherwise slide in from off-screen at the hack).
  let target = AIM_CAM;
  if (replayPlayback) {
    target = AIM_CAM;
  } else if (match.phase === 'sliding' && delivered) {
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
  const k = 1 - Math.exp(-dt * (replayPlayback ? 4.4 : 2.6));
  camera.cx += (target.cx - camera.cx) * k;
  camera.cy += (target.cy - camera.cy) * k;
  camera.scale += (target.scale - camera.scale) * k;
  if (predictionDirty) refreshPrediction();
}

function shotInfo() {
  const m = match;
  if (screen === 'drills' && drillSession) {
    const drill = CALLED_SHOT_DRILLS[drillSession.index];
    if (drillSession.awaiting && drillSession.lastResult) {
      return { headline: drillSession.lastResult.headline, detail: drillSession.lastResult.detail };
    }
    return { headline: `CALLED SHOT: ${drill.name}`, detail: drill.gradeHint };
  }
  const shot = shotStone(m.stones);
  const countingText = shot.team === null ? 'House empty — first counter takes shot.'
    : `${TEAMS[shot.team].name} counts ${shot.count} · hammer ${TEAMS[m.hammer].name}`;
  if (m.phase === 'matchDone') {
    return { headline: `${TEAMS[m.winner].name} WINS THE MATCH`, detail: countingText };
  }
  if (m.phase === 'endDone') return { headline: `${m.end > 8 ? 'EXTRA END' : `END ${m.end}`} COMPLETE`, detail: countingText };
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
    trail, replayTrail, particles, impact, banner, time,
    humanTurn: screen === 'drills' ? match.phase === 'aim'
      : screen !== 'match' ? false : isHumanTurn(match),
    venue: venue(),
    season: { open: screen === 'season', venues: SEASON_VENUES },
    achievements: {
      list: ACHIEVEMENTS, progress: achievementProgress, latest: latestAchievement,
    },
    telemetry,
    toast: achievementToast?.def ?? null,
    predictedPath,
    countingIds: scoreEnd(match.stones).counting,
    shotInfo: shotInfo(),
    drill: screen === 'drills' && drillSession ? {
      drill: CALLED_SHOT_DRILLS[drillSession.index],
      drills: CALLED_SHOT_DRILLS,
      index: drillSession.index,
      count: CALLED_SHOT_DRILLS.length,
      progress: drillProgress,
      totalStars: totalDrillStars(drillProgress),
      maxStars: DRILL_MAX_STARS,
      attempts: drillSession.attempts,
      lastResult: drillSession.lastResult,
      awaiting: drillSession.awaiting,
    } : null,
    drillStars: totalDrillStars(drillProgress),
    ladder: {
      open: screen === 'ladder',
      rivals: RIVAL_SKIPS,
      tiers: LADDER_TIERS,
      progress: ladderProgress,
      record: ladderRecord(ladderProgress),
      next: nextRival(ladderProgress),
      current: match.mode === 'ai' && match.rivalId ? rivalById(match.rivalId) : null,
    },
    replayAvailable: ghostReplay.hasRecording || !!frozenGhost,
    ghost: frozenGhost ?? (replayPlayback ? ghostReplay.sampleAt(replayPlayback.t) : null),
    ghostPath: frozenGhost?.path ?? (replayPlayback ? ghostReplay.deliveredPath() : []),
  });
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------ input wiring
/**
 * Stop everything transient before a reset / screen exit: continuous
 * audio beds, sweep hold, replay playback, and any in-progress ghost
 * recording (a partial delivery must never leak into the next match).
 * `clearReplay` also drops a finished recording (new match); leaving
 * drills keeps the finished drill throw replayable back in the match.
 */
function stopTransient(clearReplay = false) {
  audio.stopBeds();
  sweepHeld = false;
  replayPlayback = null;
  if (clearReplay || ghostReplay.recording) ghostReplay.cancel();
  aiPlan = null;
  guardSnap = null;
  impact = null;
  particles = [];
}

/** Resume timers for a match restored from behind drills/ladder. */
function resumeMatch() {
  if (match.phase === 'aim') maybeStartAiTurn();
  else if (match.phase === 'endDone') endTimer = Math.max(endTimer, 1.6);
}

function resetMatch(mode = 'ai', rivalId = null) {
  stopTransient(true);
  screen = 'match'; savedMatch = null; drillSession = null;
  const rival = mode === 'ai'
    ? rivalById(rivalId ?? nextRival(ladderProgress).rival.id) : null;
  const homeVenue = rival
    ? venueForRivalIndex(rivalIndex(rival.id)) : venue();
  match = newMatch(mode, rival ? rival.difficulty : 1);
  match.rivalId = rival?.id ?? null;
  match.venueId = homeVenue.id;
  applyVenueIce();
  telemetry = null;
  ladderRecorded = false;
  if (rival) {
    match.commentary = [
      `${homeVenue.name}: ${homeVenue.tagline}`,
      `${rival.name} — ${rival.style}. Teal holds hammer; you chase.`,
    ];
  }
  delivered = null; trail = []; replayTrail = [];
  aiTimer = 0; endTimer = 0;
  banner = {
    title: 'HURRY HARD!',
    sub: rival
      ? `${homeVenue.name} · ${iceReport(homeVenue)} · vs ${rival.name}`
      : `${homeVenue.name} · ${iceReport(homeVenue)} · hammer ${TEAMS[match.hammer].name}`,
    colour: '#f59e0b',
  };
  bannerTimer = 2.6;
  camera = { ...AIM_CAM };
  applyShotPreset('draw');
  maybeStartAiTurn();
  predictionDirty = true;
  statusEl.textContent = rival
    ? `New match against ${rival.name}, ${rival.style}.`
    : 'New two-player match.';
}

// ------------------------------------------------------------ drills + replay
function setupDrill(index, preserve = false) {
  const drill = CALLED_SHOT_DRILLS[index];
  const keep = savedMatch ?? match;
  const arena = newMatch('ai', keep.difficulty);
  // Keep the match context in the top bug: same end, score and hammer.
  arena.end = keep.end;
  arena.scores = keep.scores.map((row) => [...row]);
  arena.hammer = keep.hammer;
  arena.rivalId = keep.rivalId ?? null;
  arena.venueId = keep.venueId ?? null;
  setIceProfile(null); // drills are calibrated on neutral club ice
  arena.commentary = [...keep.commentary];
  // Thrown counts put AMBER to throw with the free-guard rule already
  // lifted, so takeout/freeze drills grade the shot, not the rulebook.
  arena.thrown = arena.hammer === 1 ? [2, 2] : [2, 3];
  arena.stones = drill.setup.map((s) => makeStone(s.team, s.x, s.y, 1));
  match = arena;
  drillSession = {
    index,
    attempts: preserve ? (drillSession?.attempts ?? 0) : 0,
    lastResult: preserve ? (drillSession?.lastResult ?? null) : null,
    awaiting: false,
    setupIds: arena.stones.map((s) => s.id),
  };
  aim = {
    aimY: drill.aim.aimY, weight: speedToWeight(drill.aim.speed),
    spin: drill.aim.spin, shotType: drill.aim.shotType,
  };
  delivered = null; trail = [];
  stopTransient();
  camera = { ...AIM_CAM };
  banner = {
    title: `CALLED SHOT — ${drill.name}`,
    sub: drill.call,
    colour: '#ffd166',
  };
  bannerTimer = 3.2;
  statusEl.textContent = `Drill ${index + 1}: ${drill.call}. ${drill.gradeHint}`;
  predictionDirty = true;
}

function enterDrills() {
  if (screen === 'drills' || match.phase === 'sliding') return;
  if (screen === 'match') savedMatch = match;
  screen = 'drills';
  setupDrill(firstUnfinishedDrill(drillProgress));
  audio.uiClick();
}

function exitDrills() {
  if (screen !== 'drills') return;
  // Leaving mid-slide: silence the beds and cancel the partial ghost
  // recording; a finished drill throw stays replayable in the match.
  stopTransient();
  match = savedMatch ?? newMatch('ai', 1);
  savedMatch = null; drillSession = null; screen = 'match';
  applyVenueIce(); // back on the venue's real ice
  delivered = null; trail = [];
  banner = null;
  camera = { ...AIM_CAM };
  applyShotPreset('draw');
  resumeMatch();
  predictionDirty = true;
  audio.uiClick();
}

// ------------------------------------------------------------ rival ladder
function enterLadder() {
  if (screen === 'ladder' || match.phase === 'sliding') return;
  if (screen === 'match') savedMatch = match;
  screen = 'ladder';
  replayPlayback = null;
  banner = null;
  statusEl.textContent = `Rival ladder. Next up: ${nextRival(ladderProgress).rival.name}.`;
  audio.uiClick();
}

function exitLadder() {
  if (screen !== 'ladder') return;
  stopTransient();
  match = savedMatch ?? match;
  savedMatch = null; screen = 'match';
  banner = null;
  camera = { ...AIM_CAM };
  applyShotPreset('draw');
  resumeMatch();
  predictionDirty = true;
  audio.uiClick();
}

// ------------------------------------------------------------ season tour
function enterSeason() {
  if (screen === 'season' || match.phase === 'sliding') return;
  if (screen === 'match') savedMatch = match;
  screen = 'season';
  replayPlayback = null;
  banner = null;
  statusEl.textContent = `Season tour map. You are at ${venue().name}.`;
  audio.uiClick();
}

function exitSeason() {
  if (screen !== 'season') return;
  stopTransient();
  match = savedMatch ?? match;
  savedMatch = null; screen = 'match';
  applyVenueIce();
  banner = null;
  camera = { ...AIM_CAM };
  applyShotPreset('draw');
  resumeMatch();
  predictionDirty = true;
  audio.uiClick();
}

/** Travel to a venue stop: its home skip, its ice, a fresh match. */
function selectVenue(index) {
  const stop = SEASON_VENUES[index];
  const rival = RIVAL_SKIPS[index];
  if (!stop || !rival || match.phase === 'sliding') return;
  if (!isUnlocked(ladderProgress, rival.id)) {
    statusEl.textContent = `${stop.name} is locked — beat ${nextRival(ladderProgress).rival.name} first.`;
    return;
  }
  resetMatch('ai', rival.id);
  audio.uiClick();
}

function selectRival(index) {
  const rival = RIVAL_SKIPS[index];
  if (!rival || match.phase === 'sliding') return;
  if (!isUnlocked(ladderProgress, rival.id)) {
    statusEl.textContent = `${rival.name} is locked — beat ${nextRival(ladderProgress).rival.name} first.`;
    return;
  }
  resetMatch('ai', rival.id);
  audio.uiClick();
}

function startReplay() {
  if (!ghostReplay.hasRecording || match.phase === 'sliding') return;
  replayPlayback = { t: 0 };
  audio.uiClick();
  statusEl.textContent = `Ghost replay: ${ghostReplay.label}.`;
}

/**
 * The one aim guard for every aim input (mouse line, weight drag, shot
 * type, turn, keys): only while actually aiming, on a human turn, on the
 * match/drill screen — never while sliding, on the AI's turn, between
 * ends, or behind the ladder board.
 */
function canAim() {
  if (frozenShot || match.phase !== 'aim') return false;
  if (screen === 'drills') return true;
  return screen === 'match' && isHumanTurn(match);
}

attachInput(canvas, {
  onFirstGesture: () => audio.initAudio(),
  isSliding: () => match.phase === 'sliding',
  onAim: (x, y) => {
    if (!canAim()) return;
    const [, wy] = screenToWorld(camera, x, y);
    aim.aimY = Math.max(-2.3, Math.min(2.3, wy));
    predictionDirty = true;
  },
  onWeight: (w) => { if (!canAim()) return; aim.weight = w; predictionDirty = true; },
  onShotType: (type) => { if (canAim()) { applyShotPreset(type); audio.uiClick(); } },
  onTurn: () => {
    if (!canAim()) return;
    aim.spin *= -1;
    aim.aimY *= -1;
    predictionDirty = true;
    audio.uiClick();
  },
  onRelease: () => {
    if (screen === 'season') {
      selectVenue(nextRival(ladderProgress).index);
      return;
    }
    if (screen === 'ladder') {
      // The big button challenges the next rival up the ladder.
      selectRival(nextRival(ladderProgress).index);
      return;
    }
    if (screen === 'drills' && drillSession?.awaiting) {
      setupDrill((drillSession.index + 1) % CALLED_SHOT_DRILLS.length);
      audio.uiClick();
      return;
    }
    if (canAim()) {
      releaseStone({ aimY: aim.aimY, speed: weightToSpeed(aim.weight), spin: aim.spin, kind: aim.shotType });
    }
  },
  onSweep: (on) => { sweepHeld = on; },
  onMode: (mode) => { resetMatch(mode); audio.uiClick(); },
  onLadder: () => enterLadder(),
  onNewMatch: () => { resetMatch(match.mode, match.rivalId); audio.uiClick(); },
  isDrill: () => screen === 'drills',
  onDrills: () => enterDrills(),
  onReplay: () => startReplay(),
  onDrillSelect: (i) => {
    if (match.phase !== 'sliding') { setupDrill(i); audio.uiClick(); }
  },
  onDrillRetry: () => {
    if (match.phase !== 'sliding') { setupDrill(drillSession.index, true); audio.uiClick(); }
  },
  onDrillNext: () => {
    if (match.phase !== 'sliding') {
      setupDrill((drillSession.index + 1) % CALLED_SHOT_DRILLS.length);
      audio.uiClick();
    }
  },
  onDrillExit: () => exitDrills(),
  isLadder: () => screen === 'ladder',
  onLadderSelect: (i) => selectRival(i),
  onLadderBack: () => exitLadder(),
  isSeason: () => screen === 'season',
  onSeason: () => enterSeason(),
  onSeasonSelect: (i) => selectVenue(i),
  onSeasonBack: () => exitSeason(),
  onKey: (key) => {
    if (key === 'm') { audio.setMuted(!audio.isMuted()); return; }
    if (key === 'g') {
      if (screen === 'drills') exitDrills();
      else { if (screen === 'season') exitSeason(); if (screen === 'ladder') exitLadder(); enterDrills(); }
      return;
    }
    if (key === 't') {
      if (screen === 'season') exitSeason();
      else { if (screen === 'drills') exitDrills(); if (screen === 'ladder') exitLadder(); enterSeason(); }
      return;
    }
    if (key === 'l') {
      if (screen === 'ladder') exitLadder();
      else { if (screen === 'drills') exitDrills(); if (screen === 'season') exitSeason(); enterLadder(); }
      return;
    }
    if (key === 'p') { startReplay(); return; }
    if (key === 'r') {
      if (screen === 'drills') { if (match.phase !== 'sliding') setupDrill(drillSession.index, true); }
      else if (screen === 'match') resetMatch(match.mode, match.rivalId);
      return;
    }
    if (key === 'n' && screen === 'drills' && match.phase !== 'sliding') {
      setupDrill((drillSession.index + 1) % CALLED_SHOT_DRILLS.length);
      return;
    }
    if (!canAim()) return;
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
  replayTrail = shot.replayTrail ?? [];
  banner = shot.banner;
  bannerTimer = 999;
  particles = shot.particles;
  impact = shot.impact ?? null;
  // Staged progress is identical in every screenshot: the cover's
  // DRILLS star count and ladder W-L match the drills shot's board.
  if (shot.drillProgress) drillProgress = shot.drillProgress;
  if (shot.ladderProgress) ladderProgress = shot.ladderProgress;
  if (shot.achievementProgress) achievementProgress = shot.achievementProgress;
  if (shot.latestAchievement) latestAchievement = shot.latestAchievement;
  if (shot.telemetry) telemetry = shot.telemetry;
  if (shot.season) { screen = 'season'; savedMatch = shot.match; }
  applyVenueIce();
  if (shot.drill) {
    screen = 'drills';
    savedMatch = shot.match;
    drillSession = shot.drill.session;
    drillProgress = shot.drill.progress;
  }
  frozenGhost = shot.ghost ?? null;
  refreshPrediction();
} else {
  resetMatch('ai');
}
requestAnimationFrame(frame);
