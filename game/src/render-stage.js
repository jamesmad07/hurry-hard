// render-stage.js — BROADCAST STAGE: the 1280x720 logical stage, sheet
// viewport and panel geometry, palette, text/button primitives and the
// clickable-rect map shared by every renderer and input.js. The sheet
// itself is painted by render-sheet.js, the players by
// render-figures.js and the HUD/panels by render-hud.js; render.js
// composes one frame from the three.

export const BROADCAST_STAGE = { width: 1280, height: 720 };
export const W = BROADCAST_STAGE.width, H = BROADCAST_STAGE.height;
export const VIEW = { x: 16, y: 92, w: 936, h: 504 };   // sheet viewport
export const PANEL = { x: 968, y: 92, w: 296, h: 504 }; // side panel

export const INK = '#f4f7fb', DIM = '#a8bcd4', PANEL_BG = '#101826', LINE = '#2c3e5c';
export const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';

/** Clickable rectangles, shared with input.js. */
export function uiRects() {
  const rects = {};
  const types = ['draw', 'guard', 'takeout', 'peel'];
  types.forEach((t, i) => { rects['shot_' + t] = { x: 16 + i * 118, y: 618, w: 110, h: 44 }; });
  rects.turn = { x: 492, y: 618, w: 118, h: 44 };
  rects.weight = { x: 626, y: 618, w: 330, h: 44 };
  rects.release = { x: 972, y: 612, w: 292, h: 56 };
  // Match panel buttons: drills/replay, season/ladder, modes, new match.
  rects.drills = { x: PANEL.x + 14, y: 444, w: 128, h: 32 };
  rects.replay = { x: PANEL.x + 150, y: 444, w: 132, h: 32 };
  rects.season = { x: PANEL.x + 14, y: 480, w: 128, h: 32 };
  rects.ladder = { x: PANEL.x + 150, y: 480, w: 132, h: 32 };
  rects.mode_ai = { x: PANEL.x + 14, y: 516, w: 128, h: 32 };
  rects.mode_2p = { x: PANEL.x + 150, y: 516, w: 132, h: 32 };
  rects.new_match = { x: PANEL.x + 14, y: 552, w: PANEL.w - 28, h: 32 };
  // Drill board: six selectable rows, then retry/next and replay/exit.
  for (let i = 0; i < 6; i++) {
    rects['drill_' + i] = { x: PANEL.x + 14, y: PANEL.y + 56 + i * 47, w: PANEL.w - 28, h: 42 };
  }
  rects.drill_retry = { x: PANEL.x + 14, y: 512, w: 128, h: 34 };
  rects.drill_next = { x: PANEL.x + 150, y: 512, w: 132, h: 34 };
  rects.drill_replay = { x: PANEL.x + 14, y: 552, w: 128, h: 34 };
  rects.drill_exit = { x: PANEL.x + 150, y: 552, w: 132, h: 34 };
  // Rival ladder board: six selectable rival rows, then back / replay.
  for (let i = 0; i < 6; i++) {
    rects['ladder_' + i] = { x: PANEL.x + 14, y: PANEL.y + 56 + i * 47, w: PANEL.w - 28, h: 42 };
  }
  rects.ladder_back = { x: PANEL.x + 14, y: 512, w: PANEL.w - 28, h: 34 };
  rects.ladder_replay = { x: PANEL.x + 14, y: 552, w: 128, h: 34 };
  rects.ladder_drills = { x: PANEL.x + 150, y: 552, w: 132, h: 34 };
  // Season tour map: six venue stops, then back / drills.
  for (let i = 0; i < 6; i++) {
    rects['season_' + i] = { x: PANEL.x + 14, y: PANEL.y + 52 + i * 56, w: PANEL.w - 28, h: 50 };
  }
  rects.season_back = { x: PANEL.x + 14, y: 524, w: 128, h: 32 };
  rects.season_drills = { x: PANEL.x + 150, y: 524, w: 132, h: 32 };
  rects.season_replay = { x: PANEL.x + 14, y: 562, w: PANEL.w - 28, h: 32 };
  return rects;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
export function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
/** Draw text, shrinking only if it would overflow `maxWidth` (never clips). */
export function fitText(ctx, str, x, y, size, maxWidth, colour = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const w = ctx.measureText(str).width;
  const fitted = w > maxWidth ? Math.max(11, size * maxWidth / w) : size;
  text(ctx, str, x, y, fitted, colour, align, weight);
  return fitted;
}
export function wrapText(ctx, str, x, y, maxWidth, size, colour) {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      text(ctx, line.trim(), x, y + lines * 17, size, colour, 'left', 600);
      line = ''; lines++;
      if (lines >= 2) return;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, y + lines * 17, size, colour, 'left', 600);
}

/** Broadcast button: filled card, top highlight, fitted label. */
export function drawButton(ctx, r, label, active, accent = '#f59e0b') {
  const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  if (active) { grad.addColorStop(0, accent); grad.addColorStop(1, accent); }
  else { grad.addColorStop(0, '#22334f'); grad.addColorStop(1, '#16233a'); }
  ctx.fillStyle = grad;
  rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
  ctx.strokeStyle = active ? accent : LINE; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, r.x + 2, r.y + 2, r.w - 4, Math.min(12, r.h * 0.36), 7); ctx.fill();
  fitText(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 16.5, r.w - 12,
    active ? '#171106' : INK, 'center', 800);
}

export function worldToScreen(cam, wx, wy) {
  return [
    VIEW.x + VIEW.w / 2 + (wx - cam.cx) * cam.scale,
    VIEW.y + VIEW.h / 2 + (wy - cam.cy) * cam.scale,
  ];
}
export function screenToWorld(cam, sx, sy) {
  return [
    cam.cx + (sx - VIEW.x - VIEW.w / 2) / cam.scale,
    cam.cy + (sy - VIEW.y - VIEW.h / 2) / cam.scale,
  ];
}
