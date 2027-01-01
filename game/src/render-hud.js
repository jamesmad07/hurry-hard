// render-hud.js — BROADCAST HUD: top score bug (END / score / full
// HAMMER: AMBER|TEAL pill), the side panel (end-by-end scoreboard,
// season-tour venue card with ice bars, achievement medal strip, shot
// telemetry, rival ladder card), the three boards that replace the
// panel (called-shot drills, rival ladder, season tour map with every
// venue's ice and lock state), the bottom controls with the named
// weight meter, and the corner banner chip that never covers the house.
import { SHEET } from './physics.js';
import { TEAMS, ENDS_IN_MATCH, STONES_PER_END, currentTeam, totalScore, endLabel } from './state.js';
import { iceBars, iceReport } from './season.js';
import {
  W, H, VIEW, PANEL, INK, DIM, PANEL_BG, LINE, FONT,
  rr, text, fitText, wrapText, drawButton, uiRects,
} from './render-stage.js';

function panelShell(ctx, accent = LINE) {
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#131e31'); grad.addColorStop(1, '#0d1524');
  ctx.fillStyle = grad;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = accent === LINE ? 1.5 : 2; ctx.stroke();
}

// ---------------------------------------------------------------- top bar
export function drawTopBar(ctx, view) {
  const m = view.match;
  const grad = ctx.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, '#16233c'); grad.addColorStop(1, '#0d1524');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 80);
  ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 80, W, 3);
  text(ctx, 'HURRY HARD!', 18, 29, 35, '#fcd34d', 'left', 900);
  text(ctx, 'SEASON TOUR · RIVAL LADDER · DRILLS', 20, 60, 14.5, DIM, 'left', 700);
  const bug = { x: 416, y: 7, w: 572, h: 66 };
  ctx.fillStyle = '#0a0f1a'; rr(ctx, bug.x, bug.y, bug.w, bug.h, 10); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
  fitText(ctx, endLabel(m), bug.x + 16, bug.y + 34, 31, 138,
    m.end > ENDS_IN_MATCH && m.phase !== 'matchDone' ? '#ffd166' : INK, 'left', 900);
  const score = `${totalScore(m, 0)} — ${totalScore(m, 1)}`;
  ctx.fillStyle = TEAMS[0].colour;
  ctx.beginPath(); ctx.arc(bug.x + 164, bug.y + 33, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  fitText(ctx, score, bug.x + 242, bug.y + 34, 40, 128, INK, 'center', 900);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.beginPath(); ctx.arc(bug.x + 320, bug.y + 33, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  const hammerTeam = TEAMS[m.hammer];
  const pill = { x: bug.x + 344, y: bug.y + 9, w: 216, h: 48 };
  const pillGrad = ctx.createLinearGradient(pill.x, pill.y, pill.x, pill.y + pill.h);
  pillGrad.addColorStop(0, hammerTeam.colour); pillGrad.addColorStop(1, hammerTeam.dark);
  ctx.fillStyle = pillGrad;
  rr(ctx, pill.x, pill.y, pill.w, pill.h, 9); ctx.fill();
  ctx.strokeStyle = hammerTeam.colour; ctx.lineWidth = 3; ctx.stroke();
  fitText(ctx, `HAMMER: ${hammerTeam.name}`, pill.x + pill.w / 2, pill.y + pill.h / 2 + 1,
    23, pill.w - 18, '#ffffff', 'center', 900);
  const thrown = m.thrown[0] + m.thrown[1];
  const ladder = view.ladder;
  const status = view.drill ? `DRILL ${view.drill.index + 1}/${view.drill.count}`
    : view.season?.open ? 'SEASON TOUR'
    : ladder?.open ? `LADDER W ${ladder.record.w}–L ${ladder.record.l}`
    : m.phase === 'matchDone' ? `${TEAMS[m.winner].name} WINS`
    : thrown === STONES_PER_END * 2 - 1 ? 'LAST STONE'
    : `STONE ${Math.min(thrown + 1, 16)}/16`;
  text(ctx, status, 1258, 30, 25,
    status === 'LAST STONE' || view.drill || ladder?.open || view.season?.open
      ? '#ffd166' : INK, 'right', 900);
  const sub = view.drill ? `CALLED SHOT · ★ ${view.drill.totalStars}/${view.drill.maxStars}`
    : view.season?.open ? `${view.venue.name} · ${iceReport(view.venue)}`
    : ladder?.open ? `NEXT: ${ladder.next.rival.name} · ${ladder.next.rival.style}`
    : m.mode === '2p' ? `2 PLAYERS · ${view.venue.name}`
    : ladder?.current ? `VS ${ladder.current.name} · ${view.venue.name}`
    : `YOU: AMBER · ${view.venue.name}`;
  fitText(ctx, sub, 1258, 60, 14.5, 262, DIM, 'right', 700);
}

function starRow(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

/** One labelled 0..1 broadcast bar (ice speed / curl). */
function drawBar(ctx, x, y, w, label, value, colour) {
  text(ctx, label, x, y, 11.5, DIM, 'left', 800);
  const bx = x + 44, bw = w - 44;
  ctx.fillStyle = '#0a0f1a';
  rr(ctx, bx, y - 6, bw, 12, 5); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = colour;
  rr(ctx, bx + 1.5, y - 4.5, Math.max(6, (bw - 3) * value), 9, 4); ctx.fill();
}

/** Medal row: earned medals gold, locked medals dim outlines. */
export function drawMedalRow(ctx, view, x, y, w) {
  const medals = view.achievements?.list ?? [];
  const earned = new Set(view.achievements?.progress.unlocked ?? []);
  const step = w / Math.max(1, medals.length);
  medals.forEach((medal, i) => {
    const cx = x + step * (i + 0.5);
    const got = earned.has(medal.id);
    ctx.beginPath(); ctx.arc(cx, y, Math.min(11, step * 0.42), 0, Math.PI * 2);
    if (got) {
      const grad = ctx.createRadialGradient(cx - 3, y - 4, 2, cx, y, 11);
      grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#d97706');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, medal.icon, cx, y + 1, 11, '#451a03', 'center', 900);
    } else {
      ctx.fillStyle = '#141f31'; ctx.fill();
      ctx.strokeStyle = '#33465f'; ctx.lineWidth = 1.2; ctx.stroke();
      text(ctx, medal.icon, cx, y + 1, 10, '#4b6079', 'center', 900);
    }
  });
}

// ---------------------------------------------------------------- boards
/** The called-shot drill board (six drills, stars, call, grade zones). */
export function drawDrillPanel(ctx, view) {
  const d = view.drill;
  panelShell(ctx, '#ffd166');
  fitText(ctx, 'CALLED-SHOT DRILLS', PANEL.x + 14, PANEL.y + 24, 19, PANEL.w - 108, '#ffd166', 'left', 900);
  text(ctx, `★ ${d.totalStars}/${d.maxStars}`, PANEL.x + PANEL.w - 14, PANEL.y + 24, 19, INK, 'right', 900);
  const rects = uiRects();
  d.drills.forEach((drill, i) => {
    const r = rects['drill_' + i];
    const current = i === d.index;
    const stars = d.progress.best[drill.id] ?? 0;
    ctx.fillStyle = current ? '#713f12' : '#141f31';
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = current ? '#ffd166' : LINE; ctx.lineWidth = current ? 2.5 : 1.5; ctx.stroke();
    text(ctx, `${i + 1}`, r.x + 16, r.y + r.h / 2 + 1, 17, current ? '#ffd166' : DIM, 'center', 900);
    fitText(ctx, drill.name, r.x + 34, r.y + 15, 17, r.w - 118, INK, 'left', 900);
    text(ctx, drill.kind.toUpperCase(), r.x + 34, r.y + 32, 12, DIM, 'left', 700);
    text(ctx, starRow(stars), r.x + r.w - 12, r.y + r.h / 2 + 1, 21,
      stars ? '#ffd166' : '#54677f', 'right', 900);
  });
  let y = PANEL.y + 56 + 6 * 47 + 8;
  fitText(ctx, d.drill.call, PANEL.x + 14, y, 15.5, PANEL.w - 28, INK, 'left', 800);
  y += 20;
  fitText(ctx, d.drill.gradeHint, PANEL.x + 14, y, 14, PANEL.w - 28, '#ffd166', 'left', 700);
  y += 20;
  if (d.lastResult) {
    fitText(ctx, `LAST: ${d.lastResult.headline}`, PANEL.x + 14, y, 16, PANEL.w - 28,
      d.lastResult.stars ? '#5eead4' : '#fca5a5', 'left', 900);
    y += 18;
    fitText(ctx, d.lastResult.detail, PANEL.x + 14, y, 13.5, PANEL.w - 28, DIM, 'left', 600);
  } else {
    fitText(ctx, `Attempt ${d.attempts + 1} — throw the called shot.`,
      PANEL.x + 14, y, 14, PANEL.w - 28, DIM, 'left', 600);
  }
  drawButton(ctx, rects.drill_retry, 'RETRY', false);
  drawButton(ctx, rects.drill_next, 'NEXT DRILL ▸', !!d.awaiting);
  drawButton(ctx, rects.drill_replay, 'GHOST REPLAY', false, '#14b8a6');
  drawButton(ctx, rects.drill_exit, 'BACK TO MATCH', false);
}

/** The rival ladder board (six skips, styles, W-L, lock state). */
export function drawLadderPanel(ctx, view) {
  const ladder = view.ladder;
  panelShell(ctx, '#14b8a6');
  fitText(ctx, 'RIVAL SKIP LADDER', PANEL.x + 14, PANEL.y + 24, 19, PANEL.w - 118, '#5eead4', 'left', 900);
  text(ctx, `W ${ladder.record.w}–L ${ladder.record.l}`, PANEL.x + PANEL.w - 14, PANEL.y + 24, 19, INK, 'right', 900);
  const rects = uiRects();
  ladder.rivals.forEach((rival, i) => {
    const r = rects['ladder_' + i];
    const beaten = ladder.progress.beaten.includes(rival.id);
    const isNext = !ladder.next.cleared && rival.id === ladder.next.rival.id;
    const locked = !beaten && !isNext && !(ladder.next.cleared && rival.id === ladder.next.rival.id);
    const rec = ladder.progress.record[rival.id] ?? { w: 0, l: 0 };
    ctx.fillStyle = isNext ? '#713f12' : beaten ? '#0f2e2a' : '#141f31';
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = isNext ? '#ffd166' : beaten ? '#14b8a6' : LINE;
    ctx.lineWidth = isNext ? 2.5 : 1.5; ctx.stroke();
    text(ctx, `${i + 1}`, r.x + 16, r.y + r.h / 2 + 1, 17,
      isNext ? '#ffd166' : beaten ? '#5eead4' : DIM, 'center', 900);
    fitText(ctx, rival.name, r.x + 34, r.y + 15, 16.5, r.w - 132, locked ? DIM : INK, 'left', 900);
    fitText(ctx, `${rival.style} · ${ladder.tiers[rival.difficulty]} · ${view.season.venues[i].name}`,
      r.x + 34, r.y + 32, 11.5, r.w - 132, DIM, 'left', 700);
    const state = beaten ? 'BEATEN ✓' : isNext ? 'NEXT UP ▸' : locked ? 'LOCKED' : 'REMATCH ▸';
    text(ctx, state, r.x + r.w - 12, r.y + 14, 13,
      beaten ? '#5eead4' : isNext ? '#ffd166' : '#54677f', 'right', 900);
    text(ctx, `W ${rec.w}–L ${rec.l}`, r.x + r.w - 12, r.y + 31, 13,
      rec.w || rec.l ? INK : '#54677f', 'right', 800);
  });
  const y = PANEL.y + 56 + 6 * 47 + 10;
  fitText(ctx, ladder.next.cleared
    ? 'LADDER CLEARED — CHAMPION REMATCH'
    : `NEXT UP: ${ladder.next.rival.name} · ${ladder.next.rival.style}`,
    PANEL.x + 14, y, 14.5, PANEL.w - 28, '#ffd166', 'left', 900);
  wrapText(ctx, `${ladder.next.rival.blurb} Beat them to unlock the next skip.`,
    PANEL.x + 14, y + 21, PANEL.w - 28, 13, DIM);
  drawButton(ctx, rects.ladder_back, 'BACK TO MATCH', false);
  drawButton(ctx, rects.ladder_replay, 'GHOST REPLAY', false, '#14b8a6');
  drawButton(ctx, rects.ladder_drills, `DRILLS ★${view.drillStars ?? 0}`, false, '#ffd166');
}

/**
 * The season tour map: six venue stops down the road, each with a mini
 * sheet in its own palette, home skip, real ice speed/curl bars and
 * BEATEN / NEXT STOP / LOCKED state, then the achievement medal row.
 * Clicking an unlocked stop travels there and starts that match.
 */
export function drawSeasonPanel(ctx, view) {
  const season = view.season;
  panelShell(ctx, '#a78bfa');
  fitText(ctx, 'SEASON TOUR', PANEL.x + 14, PANEL.y + 22, 19, PANEL.w - 150, '#c4b5fd', 'left', 900);
  const earned = view.achievements?.progress.unlocked.length ?? 0;
  text(ctx, `MEDALS ${earned}/${view.achievements?.list.length ?? 12}`,
    PANEL.x + PANEL.w - 14, PANEL.y + 22, 17, '#ffd166', 'right', 900);
  const rects = uiRects();
  // Route line behind the stops.
  ctx.strokeStyle = 'rgba(167,139,250,0.45)'; ctx.lineWidth = 3;
  ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PANEL.x + 30, PANEL.y + 78);
  ctx.lineTo(PANEL.x + 30, PANEL.y + 52 + 5 * 56 + 25);
  ctx.stroke();
  ctx.setLineDash([]);
  season.venues.forEach((venue, i) => {
    const r = rects['season_' + i];
    const rival = view.ladder.rivals[i];
    const beaten = view.ladder.progress.beaten.includes(rival.id);
    const isNext = !view.ladder.next.cleared && rival.id === view.ladder.next.rival.id;
    const locked = !beaten && !isNext && !(view.ladder.next.cleared && rival.id === view.ladder.next.rival.id);
    const here = view.venue.id === venue.id;
    ctx.fillStyle = isNext ? '#3b2a12' : beaten ? '#0f2e2a' : '#141f31';
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = here ? '#ffffff' : isNext ? '#ffd166' : beaten ? '#14b8a6' : LINE;
    ctx.lineWidth = here || isNext ? 2.5 : 1.5; ctx.stroke();
    // Mini sheet swatch in the venue palette, house at the right end.
    const sw = { x: r.x + 8, y: r.y + 9, w: 58, h: 34 };
    ctx.fillStyle = venue.palette.iceMid;
    rr(ctx, sw.x, sw.y, sw.w, sw.h, 5); ctx.fill();
    ctx.fillStyle = venue.palette.houseOuter;
    ctx.beginPath(); ctx.arc(sw.x + sw.w - 13, sw.y + sw.h / 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fbfd';
    ctx.beginPath(); ctx.arc(sw.x + sw.w - 13, sw.y + sw.h / 2, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = venue.palette.houseInner;
    ctx.beginPath(); ctx.arc(sw.x + sw.w - 13, sw.y + sw.h / 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sw.x + 34, sw.y + 3); ctx.lineTo(sw.x + 34, sw.y + sw.h - 3); ctx.stroke();
    if (locked) {
      ctx.fillStyle = 'rgba(8,12,20,0.55)';
      rr(ctx, sw.x, sw.y, sw.w, sw.h, 5); ctx.fill();
      text(ctx, '✕', sw.x + sw.w / 2, sw.y + sw.h / 2 + 1, 15, INK, 'center', 900);
    }
    const tx = r.x + 76;
    fitText(ctx, `${i + 1}. ${venue.short ?? venue.name}`, tx, r.y + 14, 14, r.w - 190,
      locked ? DIM : INK, 'left', 900);
    fitText(ctx, `${rival.name} · ${rival.style}`, tx, r.y + 30, 11.5, r.w - 150, DIM, 'left', 700);
    const bars = iceBars(venue);
    drawBar(ctx, tx, r.y + 43, 92, 'SPD', bars.speed, '#38bdf8');
    drawBar(ctx, tx + 100, r.y + 43, 92, 'CRL', bars.curl, '#a78bfa');
    const state = here ? 'HERE ▸' : beaten ? 'BEATEN ✓' : isNext ? 'NEXT ▸' : locked ? 'LOCKED' : 'REMATCH ▸';
    text(ctx, state, r.x + r.w - 10, r.y + 14, 12,
      here ? '#ffffff' : beaten ? '#5eead4' : isNext ? '#ffd166' : '#54677f', 'right', 900);
  });
  // Achievements strip under the map.
  const ay = PANEL.y + 52 + 6 * 56 + 6;
  text(ctx, 'ACHIEVEMENTS', PANEL.x + 14, ay, 12.5, DIM, 'left', 800);
  const latest = view.achievements?.latest;
  if (latest) {
    fitText(ctx, `LATEST: ${latest.name}`, PANEL.x + PANEL.w - 14, ay, 12,
      170, '#ffd166', 'right', 800);
  }
  drawMedalRow(ctx, view, PANEL.x + 14, ay + 19, PANEL.w - 28);
  drawButton(ctx, rects.season_back, 'BACK TO MATCH', false);
  drawButton(ctx, rects.season_drills, `DRILLS ★${view.drillStars ?? 0}`, false, '#ffd166');
  drawButton(ctx, rects.season_replay, view.replayAvailable ? 'GHOST REPLAY' : 'REPLAY —', false, '#14b8a6');
}

// ---------------------------------------------------------------- match panel
/**
 * Season card on the match panel: current venue, its ice report with
 * speed/curl bars, next rival + W-L + ladder pips, and the medal row.
 * The tour is never buried in a menu.
 */
function drawSeasonCard(ctx, view, y) {
  const ladder = view.ladder;
  const venue = view.venue;
  const x = PANEL.x + 14, w = PANEL.w - 28, h = 86;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#1a2440'); grad.addColorStop(1, '#121c30');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = venue.palette.boardAccent; ctx.lineWidth = 1.8; ctx.stroke();
  fitText(ctx, venue.name, x + 12, y + 15, 15.5, w - 110, INK, 'left', 900);
  text(ctx, iceReport(venue), x + w - 12, y + 15, 11.5, venue.palette.sign, 'right', 900);
  const bars = iceBars(venue);
  drawBar(ctx, x + 12, y + 34, 118, 'SPEED', bars.speed, '#38bdf8');
  drawBar(ctx, x + 142, y + 34, 114, 'CURL', bars.curl, '#a78bfa');
  if (ladder) {
    const { next, record } = ladder;
    const headline = next.cleared
      ? 'LADDER CLEARED — REMATCH'
      : `NEXT ${next.index + 1}/6 ${next.rival.name} · W${record.w}–L${record.l}`;
    fitText(ctx, headline, x + 12, y + 54, 13.5, w - 104, '#5eead4', 'left', 900);
    ladder.rivals.forEach((rival, i) => {
      const cx = x + w - 12 - (ladder.rivals.length - 1 - i) * 15;
      const beaten = ladder.progress.beaten.includes(rival.id);
      ctx.beginPath(); ctx.arc(cx, y + 54, 5.4, 0, Math.PI * 2);
      if (beaten) { ctx.fillStyle = '#14b8a6'; ctx.fill(); }
      else if (rival.id === next.rival.id) {
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(cx, y + 54, 2, 0, Math.PI * 2); ctx.fill();
      } else { ctx.strokeStyle = '#3d4f6a'; ctx.lineWidth = 1.6; ctx.stroke(); }
    });
  }
  const earned = view.achievements?.progress.unlocked.length ?? 0;
  text(ctx, `MEDALS ${earned}/${view.achievements?.list.length ?? 12}`, x + 12, y + 73, 12.5, '#ffd166', 'left', 900);
  drawMedalRow(ctx, view, x + 98, y + 73, w - 110);
}

export function drawPanel(ctx, view) {
  if (view.drill) { drawDrillPanel(ctx, view); return; }
  if (view.season?.open) { drawSeasonPanel(ctx, view); return; }
  if (view.ladder?.open) { drawLadderPanel(ctx, view); return; }
  const m = view.match;
  panelShell(ctx);
  text(ctx, m.end > ENDS_IN_MATCH && m.phase !== 'matchDone'
    ? 'SCOREBOARD — EXTRA END' : 'SCOREBOARD — BY END',
    PANEL.x + 14, PANEL.y + 22, 17, DIM, 'left', 800);
  const gx = PANEL.x + 52, gy = PANEL.y + 40, cw = 25.5, ch = 25;
  for (let e = 0; e < ENDS_IN_MATCH; e++) {
    const current = m.phase !== 'matchDone' && e === m.end - 1;
    ctx.fillStyle = current ? '#f59e0b' : '#1a2639';
    rr(ctx, gx + e * cw + 1, gy, cw - 2, 21, 4); ctx.fill();
    text(ctx, String(e + 1), gx + e * cw + cw / 2, gy + 11, 14, current ? '#14100a' : DIM, 'center', 800);
  }
  text(ctx, 'TOT', gx + ENDS_IN_MATCH * cw + 16, gy + 11, 13, DIM, 'center', 800);
  for (let team = 0; team < 2; team++) {
    const y = gy + 25 + team * (ch + 4);
    ctx.fillStyle = TEAMS[team].colour;
    ctx.beginPath(); ctx.arc(PANEL.x + 26, y + ch / 2, 11.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, TEAMS[team].name[0], PANEL.x + 26, y + ch / 2 + 1, 13, '#171106', 'center', 900);
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      ctx.fillStyle = '#0a0f1a';
      rr(ctx, gx + e * cw + 1, y, cw - 2, ch, 4); ctx.fill();
      const row = m.scores[e];
      if (row) text(ctx, String(row[team]), gx + e * cw + cw / 2, y + ch / 2 + 1, 18,
        row[team] > 0 ? TEAMS[team].light : '#54677f', 'center', 900);
    }
    ctx.fillStyle = TEAMS[team].dark;
    rr(ctx, gx + ENDS_IN_MATCH * cw + 2, y, 30, ch, 4); ctx.fill();
    fitText(ctx, String(totalScore(m, team)), gx + ENDS_IN_MATCH * cw + 17, y + ch / 2 + 1,
      19, 26, '#fff', 'center', 900);
  }
  let y = gy + 25 + 2 * (ch + 4) + 15;
  for (let team = 0; team < 2; team++) {
    text(ctx, TEAMS[team].name, PANEL.x + 14, y, 14.5, TEAMS[team].light, 'left', 800);
    if (m.hammer === team) text(ctx, 'HAMMER', PANEL.x + 88, y, 12, '#ffd166', 'left', 900);
    for (let i = 0; i < STONES_PER_END; i++) {
      const cx = PANEL.x + 168 + i * 14.5;
      ctx.fillStyle = i < STONES_PER_END - m.thrown[team] ? TEAMS[team].colour : '#26344a';
      ctx.beginPath(); ctx.arc(cx, y, 5.8, 0, Math.PI * 2); ctx.fill();
    }
    y += 22;
  }
  ctx.strokeStyle = LINE; ctx.beginPath();
  ctx.moveTo(PANEL.x + 14, y - 5); ctx.lineTo(PANEL.x + PANEL.w - 14, y - 5); ctx.stroke();
  const shot = view.shotInfo;
  fitText(ctx, shot.headline, PANEL.x + 14, y + 11, 19.5, PANEL.w - 28, INK, 'left', 900);
  fitText(ctx, shot.detail, PANEL.x + 14, y + 33, 14.5, PANEL.w - 28, DIM, 'left', 600);
  // Shot telemetry from the last delivery (real trail measurements).
  if (view.telemetry) {
    const t = view.telemetry;
    fitText(ctx,
      `TELEMETRY · release ${t.releaseSpeed.toFixed(1)} m/s · curl ${t.curlDrift.toFixed(2)} m · swept ${t.sweepSeconds.toFixed(1)}s`,
      PANEL.x + 14, y + 52, 13, PANEL.w - 28, '#7fd4f2', 'left', 700);
  }
  // One commentary line, larger — the panel breathes now.
  const line = m.commentary[0];
  if (line) fitText(ctx, line, PANEL.x + 14, y + 64, 14, PANEL.w - 28, INK, 'left', 600);
  drawSeasonCard(ctx, view, 354);
  const rects = uiRects();
  drawButton(ctx, rects.drills, `DRILLS ★${view.drillStars ?? 0}`, false, '#ffd166');
  drawButton(ctx, rects.replay, view.replayAvailable ? 'GHOST REPLAY' : 'REPLAY —', false, '#14b8a6');
  drawButton(ctx, rects.season, 'SEASON MAP', false, '#a78bfa');
  drawButton(ctx, rects.ladder, 'LADDER ▸', false, '#14b8a6');
  drawButton(ctx, rects.mode_ai, 'VS AI', m.mode === 'ai');
  drawButton(ctx, rects.mode_2p, '2 PLAYERS', m.mode === '2p');
  drawButton(ctx, rects.new_match, 'NEW MATCH', false);
}

// ---------------------------------------------------------------- controls
export function drawControls(ctx, view) {
  const m = view.match;
  const grad = ctx.createLinearGradient(0, 604, 0, H);
  grad.addColorStop(0, '#131e31'); grad.addColorStop(1, '#0d1524');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 604, W, H - 604);
  ctx.fillStyle = LINE; ctx.fillRect(0, 604, W, 2);
  const rects = uiRects();
  const aiming = m.phase === 'aim' && view.humanTurn;
  const types = [['draw', 'DRAW'], ['guard', 'GUARD'], ['takeout', 'TAKEOUT'], ['peel', 'PEEL']];
  for (const [key, label] of types) {
    drawButton(ctx, rects['shot_' + key], label, view.aim.shotType === key && aiming);
  }
  drawButton(ctx, rects.turn, view.aim.spin > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', aiming, '#14b8a6');
  const r = rects.weight;
  ctx.fillStyle = '#0a0f1a'; rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
  const zones = [[0, 0.3, '#134e4a', 'GUARD'], [0.3, 0.52, '#14532d', 'DRAW'],
    [0.52, 0.68, '#713f12', 'HACK'], [0.68, 0.84, '#7c2d12', 'BOARD'], [0.84, 1, '#7f1d1d', 'PEEL']];
  for (const [a, b, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(r.x + 6 + a * (r.w - 12), r.y + 5, (b - a) * (r.w - 12) - 2, 15);
  }
  const wx = r.x + 6 + view.aim.weight * (r.w - 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(wx - 2, r.y + 3, 4, 19);
  ctx.beginPath();
  ctx.moveTo(wx, r.y + 21); ctx.lineTo(wx - 7, r.y + 29); ctx.lineTo(wx + 7, r.y + 29);
  ctx.closePath(); ctx.fill();
  for (const [a, b, , label] of zones) {
    const lx = r.x + 6 + (a + b) / 2 * (r.w - 12);
    text(ctx, label, lx + 1, r.y + 13.5, 11.5, 'rgba(0,0,0,0.65)', 'center', 800);
    text(ctx, label, lx, r.y + 12.5, 11.5, 'rgba(255,255,255,0.95)', 'center', 800);
  }
  text(ctx, `WEIGHT ${Math.round(view.aim.weight * 100)}% · ${view.aim.speed.toFixed(1)} m/s`,
    r.x + r.w / 2, r.y + 37, 14, INK, 'center', 800);
  const rel = rects.release;
  const bigButton = (colour, label, size = 23, ink = '#171106') => {
    const g = ctx.createLinearGradient(rel.x, rel.y, rel.x, rel.y + rel.h);
    g.addColorStop(0, colour); g.addColorStop(1, colour);
    ctx.fillStyle = g;
    rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, rel.x + 3, rel.y + 3, rel.w - 6, 16, 9); ctx.fill();
    fitText(ctx, label, rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, size, rel.w - 24, ink, 'center', 900);
  };
  if (m.phase === 'sliding') {
    bigButton(view.sweeping ? '#ffd166' : '#b45309',
      view.sweeping ? 'SWEEPING! HURRY HARD!' : 'HOLD TO SWEEP (SPACE)', 21);
  } else if (view.season?.open) {
    bigButton('#a78bfa', 'CHOOSE YOUR VENUE ▸', 21, '#1e1040');
  } else if (view.ladder?.open) {
    bigButton('#14b8a6', 'CHOOSE YOUR RIVAL ▸', 21, '#04211d');
  } else if (m.phase === 'aim' && view.humanTurn) {
    bigButton(view.drill ? '#ffd166' : TEAMS[currentTeam(m) ?? 0].colour,
      view.drill ? 'THROW THE CALLED SHOT' : 'RELEASE THE STONE', view.drill ? 21 : 23);
  } else if ((m.phase === 'endDone' || m.phase === 'matchDone') && view.banner) {
    bigButton(view.banner.colour, view.banner.title, 24);
  } else {
    ctx.fillStyle = '#1a2639'; rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    const label = m.phase === 'matchDone' ? 'MATCH COMPLETE'
      : m.phase === 'endDone' ? 'END COMPLETE' : `${TEAMS[currentTeam(m) ?? 1].name} TO THROW…`;
    text(ctx, label, rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, 20, DIM, 'center', 900);
  }
  text(ctx, 'MOUSE aim · A/D line · W/S weight · SPACE sweep · T season · L ladder · G drills · P replay',
    16, 688, 13.5, '#7d90ab', 'left', 600);
  if (view.drill) {
    fitText(ctx, view.drill.drill.call, 1264, 688, 14, 520, '#ffd166', 'right', 700);
  } else if (view.season?.open) {
    fitText(ctx, 'Click an unlocked venue to travel there — ice changes with every stop.',
      1264, 688, 14, 520, '#c4b5fd', 'right', 700);
  } else if (view.ladder?.open) {
    fitText(ctx, 'Click an unlocked rival to challenge them — beat them to climb.',
      1264, 688, 14, 520, '#5eead4', 'right', 700);
  } else if (view.aim.shotType && aiming) {
    const hints = {
      draw: 'Draw: bend it onto the button. Sweep late to carry it further.',
      guard: 'Guard: park it in front of the house to protect your counters.',
      takeout: 'Takeout: hit their shot stone and roll out. Heavy weight!',
      peel: 'Peel: blast their guard clean out of play.',
    };
    text(ctx, hints[view.aim.shotType], 1264, 688, 14, '#c8d6e8', 'right', 600);
  }
  void SHEET; void FONT;
}

/** Moment banner chip, top-left of the viewport; never covers the house. */
export function drawBanner(ctx, view) {
  // Achievement toast: gold chip under the banner, earned by real play.
  if (view.toast) {
    const label = `MEDAL EARNED — ${view.toast.name}`;
    ctx.font = `900 16px ${FONT}`;
    const w = ctx.measureText(label).width + 58;
    const x = VIEW.x + 12, y = VIEW.y + (view.banner ? 86 : 12);
    ctx.fillStyle = 'rgba(40,26,4,0.94)';
    rr(ctx, x, y, w, 36, 10); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 22, y + 18, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b'; ctx.fill();
    text(ctx, view.toast.icon, x + 22, y + 19, 12, '#451a03', 'center', 900);
    text(ctx, label, x + 42, y + 19, 16, '#ffe9a8', 'left', 900);
  }
  if (!view.banner) return;
  const { title, sub, colour } = view.banner;
  const x = VIEW.x + 12, y = VIEW.y + 12;
  ctx.font = `900 21px ${FONT}`;
  const titleW = ctx.measureText(title).width;
  ctx.font = `700 14px ${FONT}`;
  const subW = ctx.measureText(sub).width;
  const w = Math.min(400, Math.max(titleW, subW) + 44);
  const h = sub ? 62 : 42;
  ctx.fillStyle = 'rgba(8,12,20,0.92)';
  rr(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = colour;
  rr(ctx, x, y, 9, h, 4); ctx.fill();
  fitText(ctx, title, x + 20, y + (sub ? 21 : h / 2 + 1), 21, w - 32, '#ffffff', 'left', 900);
  if (sub) fitText(ctx, sub, x + 20, y + 45, 14, w - 32, '#fcd34d', 'left', 700);
}
