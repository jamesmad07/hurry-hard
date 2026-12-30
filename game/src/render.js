// render.js — all canvas drawing: dark arena surround, pebbled sheet from
// above, broadcast HUD (full HAMMER: AMBER/TEAL bug, corner banner chip so
// the house is never covered), thin polished brush lane with bristle
// streaks, full-figure sweepers clear of the stone, end-by-end scoreboard
// with the rival-ladder card (next rival, W-L, ladder pips), house-cam
// picture-in-picture, the called-shot drill board with star target rings
// on the ice, the six-rival ladder board, and translucent ghost-replay
// stones. Logical stage is 1280x720; main.js scales it to the window.
import { SHEET, distToButton, inHouse } from './physics.js';
import { TEAMS, ENDS_IN_MATCH, STONES_PER_END, currentTeam, totalScore, endLabel } from './state.js';
import { hash2 } from './random.js';

export const W = 1280, H = 720;
export const VIEW = { x: 16, y: 92, w: 936, h: 504 };   // sheet viewport
export const PANEL = { x: 968, y: 92, w: 296, h: 504 }; // scoreboard panel

const INK = '#f4f7fb', DIM = '#9fb2c8', PANEL_BG = '#101826', LINE = '#2a3a52';
const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';

/** Clickable rectangles, shared with input.js. */
export function uiRects() {
  const rects = {};
  const types = ['draw', 'guard', 'takeout', 'peel'];
  types.forEach((t, i) => { rects['shot_' + t] = { x: 16 + i * 118, y: 618, w: 110, h: 44 }; });
  rects.turn = { x: 492, y: 618, w: 118, h: 44 };
  rects.weight = { x: 626, y: 618, w: 330, h: 44 };
  rects.release = { x: 972, y: 612, w: 292, h: 56 };
  rects.mode_ai = { x: PANEL.x + 14, y: 512, w: 128, h: 34 };
  rects.mode_2p = { x: PANEL.x + 150, y: 512, w: 132, h: 34 };
  rects.ladder = { x: PANEL.x + 14, y: 552, w: 128, h: 34 };
  rects.new_match = { x: PANEL.x + 150, y: 552, w: 132, h: 34 };
  // Called-shot drills + ghost replay entry points on the match panel.
  rects.drills = { x: PANEL.x + 14, y: 470, w: 128, h: 34 };
  rects.replay = { x: PANEL.x + 150, y: 470, w: 132, h: 34 };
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
  return rects;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
/** Draw text, shrinking only if it would overflow `maxWidth` (never clips). */
function fitText(ctx, str, x, y, size, maxWidth, colour = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const w = ctx.measureText(str).width;
  const fitted = w > maxWidth ? Math.max(11, size * maxWidth / w) : size;
  text(ctx, str, x, y, fitted, colour, align, weight);
  return fitted;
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

// ---------------------------------------------------------------- arena
function drawCrowd(ctx, cam, time) {
  // Dark surround with rows of spectator silhouettes beyond the boards.
  ctx.fillStyle = '#0a0f1a';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const [, topY] = worldToScreen(cam, 0, -3.55);
  const [, botY] = worldToScreen(cam, 0, 3.55);
  const rows = [
    { from: VIEW.y, to: Math.min(topY, VIEW.y + VIEW.h), dir: 1 },
    { from: Math.max(botY, VIEW.y), to: VIEW.y + VIEW.h, dir: -1 },
  ];
  for (const row of rows) {
    const height = row.to - row.from;
    if (height < 14) continue;
    // Trimmed crowd: at most three dim rows hugging the boards, so the
    // sheet (not the stands) owns the frame even in the full-sheet view.
    const rowCount = Math.min(3, Math.floor(height / 17));
    for (let r = 0; r < rowCount; r++) {
      const y = row.dir > 0 ? row.to - 10 - r * 17 : row.from + 10 + r * 17;
      for (let x = VIEW.x + 8; x < VIEW.x + VIEW.w - 6; x += 15) {
        const h = hash2(x * 3 + r * 91, r * 17 + (row.dir > 0 ? 0 : 500));
        const bob = Math.sin(time * 2.1 + h * 40) * (h > 0.86 ? 2.4 : 0.7);
        const shade = 26 + h * 46;
        ctx.fillStyle = h > 0.93 ? '#7c4a12' : h > 0.88 ? '#134e4a'
          : `rgb(${shade * 0.8 | 0},${shade | 0},${shade * 1.5 | 0})`;
        ctx.beginPath();
        ctx.arc(x + h * 5, y + bob, 4.6, 0, Math.PI * 2); // head
        ctx.fill();
        ctx.fillRect(x + h * 5 - 5, y + 4 + bob, 10, 7);   // shoulders
      }
    }
  }
  // Crowd behind the house at the far end: three columns only, then dark
  // arena, so close-ups do not grow a wide spectator wall on the right.
  const [endX] = worldToScreen(cam, 3.55, 0);
  if (endX < VIEW.x + VIEW.w) {
    const crowdRight = Math.min(VIEW.x + VIEW.w - 6, endX + 48);
    for (let x = Math.max(endX, VIEW.x); x < crowdRight; x += 15) {
      for (let y = VIEW.y + 14; y < VIEW.y + VIEW.h - 8; y += 17) {
        const h = hash2(x * 7, y * 3);
        const bob = Math.sin(time * 2.1 + h * 40) * (h > 0.86 ? 2.4 : 0.7);
        const shade = 26 + h * 46;
        ctx.fillStyle = h > 0.93 ? '#7c4a12' : h > 0.88 ? '#134e4a'
          : `rgb(${shade * 0.8 | 0},${shade | 0},${shade * 1.5 | 0})`;
        ctx.beginPath(); ctx.arc(x + h * 5, y + bob, 4.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x + h * 5 - 5, y + 4 + bob, 10, 7);
      }
    }
  }
  // Arena light glow over the sheet.
  const glow = ctx.createRadialGradient(W * 0.38, VIEW.y + 60, 60, W * 0.38, VIEW.y + 60, 720);
  glow.addColorStop(0, 'rgba(190,220,255,0.13)');
  glow.addColorStop(1, 'rgba(190,220,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
}

function drawBoards(ctx, cam) {
  // Advertising boards along both sides of the sheet.
  const ads = ['SWEEP · GUARD · TAKEOUT', 'RIVAL SKIP LADDER', 'CALLED-SHOT DRILLS ★★★', '8 ENDS · 16 STONES', 'FREE GUARD ZONE', 'GHOST REPLAY'];
  for (const side of [-1, 1]) {
    const [x0, y0] = worldToScreen(cam, -21.4, side * 2.92);
    const [x1, y1] = worldToScreen(cam, 3.1, side * 3.5);
    const top = Math.min(y0, y1), height = Math.abs(y1 - y0);
    if (height < 6 || top > VIEW.y + VIEW.h || top + height < VIEW.y) continue;
    ctx.fillStyle = side < 0 ? '#16233c' : '#1b2a47';
    ctx.fillRect(x0, top, x1 - x0, height);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x0, side < 0 ? top + height - 3 : top, x1 - x0, 3);
    if (height > 20) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, top, x1 - x0, height); ctx.clip();
      const step = Math.max(190, cam.scale * 4.6);
      for (let i = 0; i < 8; i++) {
        text(ctx, ads[i % ads.length], x0 + 20 + i * step, top + height / 2,
          Math.min(18, height * 0.52), i % 2 ? '#5eead4' : '#fcd34d', 'left', 800);
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- sheet
function drawSheet(ctx, cam) {
  const [x0, y0] = worldToScreen(cam, -21.4, -SHEET.halfWidth - 0.55);
  const [x1, y1] = worldToScreen(cam, 3.1, SHEET.halfWidth + 0.55);
  const ice = ctx.createLinearGradient(x0, y0, x0, y1);
  ice.addColorStop(0, '#dfeaf4'); ice.addColorStop(0.5, '#f4f9fc'); ice.addColorStop(1, '#d7e5f0');
  ctx.fillStyle = ice;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Pebbled texture: deterministic droplets frozen into the ice.
  const step = 0.17;
  const wx0 = Math.max(-21.4, cam.cx - VIEW.w / 2 / cam.scale);
  const wx1 = Math.min(3.1, cam.cx + VIEW.w / 2 / cam.scale);
  for (let gx = Math.floor(wx0 / step); gx * step < wx1; gx++) {
    for (let gy = -17; gy <= 17; gy++) {
      const h = hash2(gx, gy);
      if (h < 0.32) continue;
      const [sx, sy] = worldToScreen(cam, gx * step + h * 0.09, gy * step + (h * 7 % 1) * 0.09);
      ctx.fillStyle = h > 0.8 ? 'rgba(255,255,255,0.85)' : 'rgba(148,178,205,0.35)';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, cam.scale * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const line = (wx, colour, widthM, from = -SHEET.halfWidth, to = SHEET.halfWidth) => {
    const [ax, ay] = worldToScreen(cam, wx, from);
    const [, by] = worldToScreen(cam, wx, to);
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1.5, widthM * cam.scale);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, by); ctx.stroke();
  };
  // Centre line and tee line.
  const [clx0, cly] = worldToScreen(cam, -21.4, 0);
  const [clx1] = worldToScreen(cam, 3.1, 0);
  ctx.strokeStyle = 'rgba(20,90,140,0.4)'; ctx.lineWidth = Math.max(1.5, 0.035 * cam.scale);
  ctx.beginPath(); ctx.moveTo(clx0, cly); ctx.lineTo(clx1, cly); ctx.stroke();
  line(SHEET.teeX, 'rgba(20,90,140,0.55)', 0.04);
  line(SHEET.hogX, '#d63a2f', 0.11);            // hog line
  line(SHEET.backX, 'rgba(20,90,140,0.7)', 0.05); // back line
  line(-20.9, 'rgba(20,90,140,0.35)', 0.04);    // delivery end
  // Sidelines.
  for (const side of [-1, 1]) {
    const [ax, ay] = worldToScreen(cam, -21.4, side * SHEET.halfWidth);
    const [bx] = worldToScreen(cam, 3.1, side * SHEET.halfWidth);
    ctx.strokeStyle = '#20507a'; ctx.lineWidth = Math.max(2, 0.05 * cam.scale);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, ay); ctx.stroke();
  }
  // Hacks: the rubber footholds at the delivery end.
  for (const side of [-1, 1]) {
    const [hx, hy] = worldToScreen(cam, SHEET.hackX - 0.15, side * 0.16);
    ctx.fillStyle = '#26313f';
    ctx.fillRect(hx - 0.16 * cam.scale, hy - 0.035 * cam.scale, 0.32 * cam.scale, 0.07 * cam.scale);
  }
  drawHouse(ctx, cam);
}

function drawHouse(ctx, cam) {
  const [cx, cy] = worldToScreen(cam, SHEET.teeX, 0);
  const rings = [
    [SHEET.houseR, '#1d6fb8'], [1.22, '#f7fafc'], [0.61, '#d63a2f'], [0.15, '#f7fafc'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,40,70,0.35)'; ctx.lineWidth = 1.5;
  for (const [r] of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale, 0, Math.PI * 2); ctx.stroke();
  }
  if (cam.scale > 55) {
    text(ctx, '12', cx, cy - (SHEET.houseR - 0.3) * cam.scale, 15, 'rgba(255,255,255,0.85)', 'center', 800);
    text(ctx, '8', cx, cy - 0.92 * cam.scale, 13, 'rgba(30,80,130,0.7)', 'center', 800);
    text(ctx, '4', cx, cy - 0.38 * cam.scale, 12, 'rgba(255,255,255,0.9)', 'center', 800);
  }
}

// ---------------------------------------------------------------- stones
function drawStone(ctx, cam, s, time, highlight = false) {
  const [x, y] = worldToScreen(cam, s.x, s.y);
  const r = Math.max(9, SHEET.stoneR * cam.scale);
  if (x < VIEW.x - 40 || x > VIEW.x + VIEW.w + 40 || y < VIEW.y - 40 || y > VIEW.y + VIEW.h + 40) return;
  // Shadow.
  ctx.fillStyle = 'rgba(15,35,60,0.30)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.16, y + r * 0.34, r * 0.98, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, '#8b95a1'); body.addColorStop(0.55, '#5d6672'); body.addColorStop(1, '#39414c');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Speckle, fixed per stone so it rotates with the handle.
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.96, 0, Math.PI * 2); ctx.clip();
  for (let i = 0; i < 26; i++) {
    const h1 = hash2(s.id * 131, i), h2 = hash2(i * 17, s.id * 57);
    const ang = h1 * Math.PI * 2 + s.angle, rad = Math.sqrt(h2) * r * 0.9;
    ctx.fillStyle = h1 > 0.5 ? 'rgba(230,238,246,0.5)' : 'rgba(20,26,34,0.45)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, Math.max(0.7, r * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Running band + coloured top and handle, rotated by the stone's angle.
  ctx.strokeStyle = 'rgba(240,246,252,0.55)'; ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.stroke();
  const team = TEAMS[s.team];
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI); ctx.fill();
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(x, y, r * 0.58, 0, Math.PI * 2); ctx.fill();
  const hx = Math.cos(s.angle), hy = Math.sin(s.angle);
  ctx.strokeStyle = team.dark; ctx.lineWidth = Math.max(2.4, r * 0.2); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - hx * r * 0.42, y - hy * r * 0.42);
  ctx.lineTo(x + hx * r * 0.42, y + hy * r * 0.42);
  ctx.stroke();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(x + hx * r * 0.42, y + hy * r * 0.42, Math.max(1.8, r * 0.13), 0, Math.PI * 2); ctx.fill();
  // Specular kiss.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.44, r * 0.2, r * 0.11, -0.7, 0, Math.PI * 2); ctx.fill();
  if (highlight) {
    const pulse = 1 + Math.sin(time * 5) * 0.06;
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(x, y, r * 1.5 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.5 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ---------------------------------------------------------------- people
/**
 * One full figure (jacket, legs, head + cap, both arms on the broom).
 * `broom` is the screen point where the broom pad scrubs the ice, or null
 * for a resting broom beside the figure; `padAngle` orients the pad across
 * the direction of travel. The body stays clear of the stone: callers place
 * the figure beside/ahead of it and only the pad reaches toward the lane.
 */
function drawFigure(ctx, x, y, scale, colour, dark, lean, broom, padAngle, sweeping, time) {
  const s = scale;
  ctx.fillStyle = 'rgba(15,35,60,0.30)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + s * 0.46, s * 0.38, s * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  // Legs in a sliding stride, with shoes.
  ctx.strokeStyle = '#1c2735'; ctx.lineWidth = Math.max(3, s * 0.16); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.1); ctx.lineTo(x - s * 0.36, y + s * 0.44);
  ctx.moveTo(x, y + s * 0.1); ctx.lineTo(x + s * 0.32, y + s * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#0d141f';
  ctx.beginPath(); ctx.ellipse(x - s * 0.38, y + s * 0.46, s * 0.13, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + s * 0.34, y + s * 0.44, s * 0.13, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  // Jacket: a filled torso leaning into the work, not a stick.
  const hipX = x, hipY = y + s * 0.12;
  const shoX = x + lean * s * 0.3, shoY = y - s * 0.36;
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(6, s * 0.42); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(shoX, shoY); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, s * 0.1);
  ctx.beginPath(); ctx.moveTo(hipX, hipY + s * 0.02); ctx.lineTo(shoX, shoY + s * 0.04); ctx.stroke();
  // Head with team cap.
  const hx = x + lean * s * 0.36, hy = y - s * 0.54;
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(hx, hy, s * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(hx, hy - s * 0.04, s * 0.2, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
  ctx.fillRect(hx + lean * s * 0.1, hy - s * 0.08, s * 0.24, s * 0.07); // cap brim
  // Broom: pad flat on the ice, handle up to both hands.
  const bx = broom ? broom[0] : x + s * 0.52;
  const by = broom ? broom[1] : y + s * 0.44;
  const gripX = bx + (shoX - bx) * 0.42, gripY = by + (shoY - by) * 0.42 - s * 0.08;
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(2.6, s * 0.13); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoX, shoY + s * 0.06); ctx.lineTo(gripX, gripY);
  ctx.moveTo(shoX - s * 0.05, shoY + s * 0.16); ctx.lineTo(bx + (gripX - bx) * 0.45, by + (gripY - by) * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = Math.max(2.2, s * 0.08);
  ctx.beginPath(); ctx.moveTo(gripX, gripY); ctx.lineTo(bx, by); ctx.stroke();
  // Pad shadow, then the pad itself scrubbing across the lane.
  ctx.fillStyle = 'rgba(15,35,60,0.25)';
  ctx.beginPath(); ctx.ellipse(bx + 2, by + 3, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sweeping ? '#26313f' : '#4b5563';
  ctx.beginPath(); ctx.ellipse(bx, by, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = sweeping ? '#ffd166' : 'rgba(30,41,59,0.7)'; ctx.lineWidth = sweeping ? 2.2 : 1.2;
  ctx.beginPath(); ctx.ellipse(bx, by, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.stroke();
}

function drawSweepers(ctx, cam, stone, sweeping, time) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const dirx = speed > 0.05 ? stone.vx / speed : 1;
  const diry = speed > 0.05 ? stone.vy / speed : 0;
  const team = TEAMS[stone.team];
  // Figure size grows with the camera but is capped so a close-up takeout
  // does not turn the sweepers into giants covering the house.
  const figScale = Math.min(46, Math.max(18, cam.scale * 0.44));
  const padAngle = Math.atan2(dirx, -diry); // pad across the travel line
  for (const side of [-1, 1]) {
    // Body ahead of and beside the stone, well clear of its granite;
    // only the broom pad reaches in, scrubbing the ice just in front.
    const wx = stone.x + dirx * 0.66 - diry * side * 0.64;
    const wy = stone.y + diry * 0.66 + dirx * side * 0.64;
    const [sx, sy] = worldToScreen(cam, wx, wy);
    const scrub = sweeping ? Math.sin(time * 17 + side * 2.1) * 0.07 : 0;
    const broomWx = stone.x + dirx * 0.44 - diry * (side * 0.2 + scrub);
    const broomWy = stone.y + diry * 0.44 + dirx * (side * 0.2 + scrub);
    const broom = worldToScreen(cam, broomWx, broomWy);
    drawFigure(ctx, sx, sy, figScale, team.colour, team.dark, dirx * 0.85,
      broom, padAngle, sweeping, time + side);
  }
}

// ---------------------------------------------------------------- overlays on sheet
/**
 * The polished brush lane: one thin translucent lane that curves with the
 * stone (offsets are perpendicular to travel, not just vertical), edged
 * faintly and scored with hairline bristle streaks. It fades toward the
 * tail. `ghost` renders the previous stone's lane as a replay reference.
 * No text is drawn on the ice.
 */
function drawTrail(ctx, cam, trail, ghost = false) {
  if (!trail || trail.length < 2) return;
  const pts = trail.map((p, i) => {
    const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    return { x: p.x, y: p.y, nx: -dy / len, ny: dx / len };
  });
  const lanePath = (offset) => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [sx, sy] = worldToScreen(cam, p.x + p.nx * offset, p.y + p.ny * offset);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Polished lane body, drawn in fading segments (brightest at the stone).
  const seg = Math.max(1, Math.floor(pts.length / 14));
  for (let i = 0; i < pts.length - 1; i += seg) {
    const t = i / (pts.length - 1);
    const alpha = (ghost ? 0.06 : 0.16) + t * (ghost ? 0.08 : 0.2);
    ctx.strokeStyle = ghost ? `rgba(45,212,191,${alpha})` : `rgba(147,197,253,${alpha})`;
    ctx.lineWidth = Math.max(3, 0.3 * cam.scale);
    ctx.beginPath();
    for (let j = i; j <= Math.min(pts.length - 1, i + seg); j++) {
      const [sx, sy] = worldToScreen(cam, pts[j].x, pts[j].y);
      if (j === i) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  // Faint lane edges.
  for (const offset of [-0.16, 0.16]) {
    ctx.strokeStyle = ghost ? 'rgba(20,184,166,0.28)' : 'rgba(71,116,160,0.3)';
    ctx.lineWidth = Math.max(1, 0.022 * cam.scale);
    lanePath(offset);
    ctx.stroke();
  }
  // Hairline bristle streaks inside the lane.
  const streaks = ghost ? [[0, 'rgba(13,148,136,0.55)']]
    : [[-0.09, 'rgba(180,130,50,0.34)'], [0, 'rgba(255,255,255,0.5)'], [0.09, 'rgba(180,130,50,0.34)']];
  for (const [offset, colour] of streaks) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1, 0.018 * cam.scale);
    ctx.setLineDash(ghost ? [7, 7] : [13, 9]);
    lanePath(offset);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/**
 * Called-shot target rings on the ice: three dashed rings for the 3/2/1
 * star zones around the target spot, a stone-size centre ring, and a
 * labelled chip so the call reads at contact-sheet size.
 */
function drawDrillTarget(ctx, cam, view) {
  if (!view.drill) return;
  const { drill } = view.drill;
  const [tx, ty] = worldToScreen(cam, drill.target.x, drill.target.y);
  const zones = drill.kind === 'guard' ? [0.35, 0.8, 1.3]
    : drill.kind === 'freeze' ? [0.31, 0.54, 0.89]
    : drill.kind === 'takeout' ? [0.19, 0.45, 0.75] : [0.3, 0.75, 1.25];
  const colours = ['#ffd166', 'rgba(255,209,102,0.75)', 'rgba(255,255,255,0.55)'];
  zones.forEach((r, i) => {
    ctx.strokeStyle = colours[i];
    ctx.lineWidth = i === 0 ? 3.4 : 2.2;
    ctx.setLineDash(i === 0 ? [] : [7, 6]);
    ctx.beginPath(); ctx.arc(tx, ty, Math.max(10, r * cam.scale), 0, Math.PI * 2); ctx.stroke();
  });
  ctx.setLineDash([]);
  // Star chips on the three rings, fanned at different angles so they
  // never stack on each other or on the target stone.
  const starLabels = ['★★★', '★★', '★'];
  const starAngles = [-Math.PI / 2, -Math.PI / 5, Math.PI / 6];
  zones.forEach((r, i) => {
    const rad = Math.max(10, r * cam.scale);
    const sx = tx + Math.cos(starAngles[i]) * rad;
    const sy = ty + Math.sin(starAngles[i]) * rad;
    ctx.font = `900 13px ${FONT}`;
    const w = ctx.measureText(starLabels[i]).width + 12;
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    rr(ctx, sx - w / 2, sy - 11, w, 22, 6); ctx.fill();
    text(ctx, starLabels[i], sx, sy + 1, 13, '#ffd166', 'center', 900);
  });
  // Target label chip, offset so it never sits on the house centre.
  const label = `${drill.target.label} TARGET`;
  ctx.font = `900 15px ${FONT}`;
  const lw = ctx.measureText(label).width + 22;
  const lx = Math.min(VIEW.x + VIEW.w - lw - 8, Math.max(VIEW.x + 8, tx - lw / 2));
  const ly = Math.max(VIEW.y + 8, ty - Math.max(10, zones[2] * cam.scale) - 58);
  ctx.fillStyle = 'rgba(8,12,20,0.9)';
  rr(ctx, lx, ly, lw, 27, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, lx + lw / 2, ly + 14, 15, '#ffd166', 'center', 900);
}

/**
 * Ghost replay stones: the previous delivery played back translucent with
 * dashed outlines over the live sheet, the thrown ghost labelled, plus a
 * progress chip. The ghost never hides the live stones underneath.
 */
function drawGhostReplay(ctx, cam, view) {
  if (!view.ghost || !view.ghost.stones?.length) return;
  for (const s of view.ghost.stones) {
    if (s.out) continue;
    const [x, y] = worldToScreen(cam, s.x, s.y);
    const r = Math.max(9, SHEET.stoneR * cam.scale);
    if (x < VIEW.x - 40 || x > VIEW.x + VIEW.w + 40 || y < VIEW.y - 40 || y > VIEW.y + VIEW.h + 40) continue;
    ctx.save();
    ctx.globalAlpha = s.delivered ? 0.62 : 0.38;
    drawStone(ctx, cam, s, view.time);
    ctx.restore();
    ctx.strokeStyle = s.delivered ? '#ffffff' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = s.delivered ? 3 : 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (s.delivered) {
      ctx.font = `900 13px ${FONT}`;
      const label = 'GHOST REPLAY';
      const w = ctx.measureText(label).width + 18;
      const lx = Math.min(VIEW.x + VIEW.w - w - 8, Math.max(VIEW.x + 8, x - w / 2));
      const ly = Math.max(VIEW.y + 8, y - r - 34);
      ctx.fillStyle = 'rgba(8,12,20,0.9)';
      rr(ctx, lx, ly, w, 24, 6); ctx.fill();
      ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, label, lx + w / 2, ly + 13, 13, '#5eead4', 'center', 900);
    }
  }
}

function drawPrediction(ctx, cam, view) {
  const path = view.predictedPath;
  if (!path || path.length < 2) return;
  // Curving prediction line: dark casing under a bright dashed core so the
  // bend of the curl reads even shrunk to a contact-sheet thumbnail.
  for (const [colour, width, dash] of [
    ['rgba(120,53,15,0.9)', 7.5, [0.1, 11]],
    ['rgba(255,255,255,0.98)', 4, [0.1, 11]],
  ]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width; ctx.setLineDash(dash); ctx.lineCap = 'round';
    ctx.beginPath();
    path.forEach((p, i) => {
      const [sx, sy] = worldToScreen(cam, p.x, p.y);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const end = path[path.length - 1];
  const [ex, ey] = worldToScreen(cam, end.x, end.y);
  const r = Math.max(11, SHEET.stoneR * cam.scale);
  const teamColour = TEAMS[currentTeam(view.match) ?? 0].colour;
  // Landing ring: stone-size ghost with a pulsing outer ring and centre dot.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = teamColour; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.stroke();
  const pulse = r * (1.45 + Math.sin(view.time * 4) * 0.12);
  ctx.strokeStyle = teamColour; ctx.lineWidth = 2.6; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(ex, ey, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(ex, ey, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,53,15,0.9)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(ex, ey, 3.4, 0, Math.PI * 2); ctx.stroke();
  // Skip's broom target at the tee.
  const [tx, ty] = worldToScreen(cam, SHEET.teeX, view.aim.aimY);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(tx - 11, ty); ctx.lineTo(tx + 11, ty);
  ctx.moveTo(tx, ty - 11); ctx.lineTo(tx, ty + 11);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, ty, 14, 0, Math.PI * 2); ctx.stroke();
}

function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const [sx, sy] = worldToScreen(cam, p.x, p.y);
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** House-cam picture-in-picture while aiming; full-sheet strip while close. */
function drawPiP(ctx, view) {
  const close = view.camera.scale > 58;
  if (!close) {
    const box = { x: VIEW.x + 14, y: VIEW.y + VIEW.h - 184, w: 262, h: 170 };
    ctx.save();
    rr(ctx, box.x, box.y, box.w, box.h, 12); ctx.clip();
    const cam = { cx: -0.35, cy: 0, scale: 44 };
    const saved = { ...VIEW };
    // Temporarily map through the PiP box by shifting the viewport maths.
    const shiftX = box.x + box.w / 2 - (VIEW.x + VIEW.w / 2);
    const shiftY = box.y + box.h / 2 - (VIEW.y + VIEW.h / 2);
    ctx.translate(shiftX, shiftY);
    drawSheet(ctx, cam);
    for (const s of view.match.stones) if (!s.out) drawStone(ctx, cam, s, view.time);
    ctx.restore();
    rr(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(10,15,26,0.85)';
    rr(ctx, box.x + 10, box.y + 8, 104, 24, 6); ctx.fill();
    text(ctx, 'HOUSE CAM', box.x + 62, box.y + 20, 14, '#fcd34d', 'center', 800);
    void saved;
  } else {
    // Full-sheet strip so the whole sheet stays readable in close-up.
    const box = { x: VIEW.x + 12, y: VIEW.y + VIEW.h - 52, w: 640, h: 42 };
    ctx.fillStyle = 'rgba(10,15,26,0.88)';
    rr(ctx, box.x, box.y, box.w, box.h, 9); ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, 'FULL SHEET', box.x + 12, box.y + box.h / 2 + 1, 12.5, '#fcd34d', 'left', 900);
    const mapX = (wx) => box.x + 92 + (wx + 21.4) / 24.5 * (box.w - 106);
    const mapY = (wy) => box.y + box.h / 2 + wy * 6.4;
    ctx.fillStyle = '#e8f1f8';
    ctx.fillRect(mapX(-21.4), mapY(-2.4), mapX(3.1) - mapX(-21.4), 30.7);
    ctx.fillStyle = '#1d6fb8';
    ctx.beginPath(); ctx.arc(mapX(0), mapY(0), 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d63a2f';
    ctx.beginPath(); ctx.arc(mapX(0), mapY(0), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mapX(SHEET.hogX), mapY(-2.4)); ctx.lineTo(mapX(SHEET.hogX), mapY(2.4)); ctx.stroke();
    for (const s of view.match.stones) {
      if (s.out) continue;
      ctx.fillStyle = TEAMS[s.team].colour;
      ctx.beginPath(); ctx.arc(mapX(s.x), mapY(s.y), 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- HUD
function drawTopBar(ctx, view) {
  const m = view.match;
  ctx.fillStyle = PANEL_BG;
  ctx.fillRect(0, 0, W, 80);
  ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 80, W, 3);
  text(ctx, 'HURRY HARD!', 18, 30, 34, '#fcd34d', 'left', 900);
  text(ctx, 'RIVAL LADDER · DRILLS · GHOST REPLAY', 20, 60, 14.5, DIM, 'left', 700);
  // Broadcast score bug: big enough to read shrunk to a contact sheet.
  // The hammer pill is wide enough for the full team name — HAMMER: AMBER
  // or HAMMER: TEAL, never an abbreviation, never clipped.
  const bug = { x: 416, y: 7, w: 572, h: 66 };
  ctx.fillStyle = '#0a0f1a'; rr(ctx, bug.x, bug.y, bug.w, bug.h, 10); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
  // EXTRA END past end 8 (state.endLabel), fitted so it never clips.
  fitText(ctx, endLabel(m), bug.x + 16, bug.y + 34, 31, 138,
    m.end > ENDS_IN_MATCH && m.phase !== 'matchDone' ? '#ffd166' : INK, 'left', 900);
  const score = `${totalScore(m, 0)} — ${totalScore(m, 1)}`;
  ctx.fillStyle = TEAMS[0].colour;
  ctx.beginPath(); ctx.arc(bug.x + 164, bug.y + 33, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Fitted, not fixed: two-digit totals (10 — 10 in an extra end) shrink
  // instead of running under the team dots or the hammer pill.
  fitText(ctx, score, bug.x + 242, bug.y + 34, 40, 128, INK, 'center', 900);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.beginPath(); ctx.arc(bug.x + 320, bug.y + 33, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Hammer pill: full name, high contrast, measured to fit with padding.
  const hammerTeam = TEAMS[m.hammer];
  const pill = { x: bug.x + 344, y: bug.y + 9, w: 216, h: 48 };
  ctx.fillStyle = hammerTeam.dark;
  rr(ctx, pill.x, pill.y, pill.w, pill.h, 9); ctx.fill();
  ctx.strokeStyle = hammerTeam.colour; ctx.lineWidth = 3; ctx.stroke();
  fitText(ctx, `HAMMER: ${hammerTeam.name}`, pill.x + pill.w / 2, pill.y + pill.h / 2 + 1,
    23, pill.w - 18, '#ffffff', 'center', 900);
  const thrown = m.thrown[0] + m.thrown[1];
  const ladder = view.ladder;
  const status = view.drill ? `DRILL ${view.drill.index + 1}/${view.drill.count}`
    : ladder?.open ? `LADDER W ${ladder.record.w}–L ${ladder.record.l}`
    : m.phase === 'matchDone' ? `${TEAMS[m.winner].name} WINS`
    : thrown === STONES_PER_END * 2 - 1 ? 'LAST STONE'
    : `STONE ${Math.min(thrown + 1, 16)}/16`;
  text(ctx, status, 1258, 30, 25,
    status === 'LAST STONE' || view.drill || ladder?.open ? '#ffd166' : INK, 'right', 900);
  const sub = view.drill ? `CALLED SHOT · ★ ${view.drill.totalStars}/${view.drill.maxStars}`
    : ladder?.open ? `NEXT: ${ladder.next.rival.name} · ${ladder.next.rival.style}`
    : m.mode === '2p' ? '2 PLAYERS · HOT-SEAT'
    : ladder?.current ? `VS ${ladder.current.name} · ${ladder.current.style}`
    : `YOU: AMBER · AI: ${['ROOKIE', 'CLUB', 'CHAMPION'][m.difficulty]}`;
  fitText(ctx, sub, 1258, 60, 14.5, 262, DIM, 'right', 700);
}

function starRow(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

/**
 * The called-shot drill board: six selectable drills with best stars,
 * the current call and grade zones, the last graded result, and
 * retry/next/replay/exit. Replaces the scoreboard while drilling; the
 * END / score / HAMMER bug stays in the top bar throughout.
 */
function drawDrillPanel(ctx, view) {
  const d = view.drill;
  ctx.fillStyle = PANEL_BG;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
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
  // Current call + grade zones + last result.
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

/**
 * The rival-ladder card on the match panel: who is next up the ladder,
 * their style, your W-L against the ladder, and six pips for the six
 * skips (filled = beaten, ringed = next). Visible all match, so the
 * climb is never buried in a menu.
 */
function drawLadderCard(ctx, view, y) {
  const ladder = view.ladder;
  if (!ladder) return;
  const { next, record } = ladder;
  const x = PANEL.x + 14, w = PANEL.w - 28, h = 48;
  ctx.fillStyle = '#141f31';
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = '#14b8a6'; ctx.lineWidth = 1.8; ctx.stroke();
  const headline = next.cleared
    ? 'LADDER CLEARED — CHAMPION REMATCH'
    : `NEXT RIVAL ${next.index + 1}/6 · ${next.rival.name}`;
  fitText(ctx, headline, x + 12, y + 15, 16, w - 24, '#5eead4', 'left', 900);
  // Ladder pips: beaten filled teal, next ringed amber, locked dim.
  ladder.rivals.forEach((rival, i) => {
    const cx = x + w - 12 - (ladder.rivals.length - 1 - i) * 15;
    const beaten = ladder.progress.beaten.includes(rival.id);
    ctx.beginPath(); ctx.arc(cx, y + 35, 5.4, 0, Math.PI * 2);
    if (beaten) { ctx.fillStyle = '#14b8a6'; ctx.fill(); }
    else if (rival.id === next.rival.id) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx, y + 35, 2, 0, Math.PI * 2); ctx.fill();
    } else { ctx.strokeStyle = '#3d4f6a'; ctx.lineWidth = 1.6; ctx.stroke(); }
  });
  fitText(ctx, `${next.rival.style} · W ${record.w}–L ${record.l}`,
    x + 12, y + 35, 13.5, w - 112, INK, 'left', 700);
}

/**
 * The rival ladder board: six named skips with their calling style,
 * tier, your W-L against each, and BEATEN / NEXT UP / LOCKED state.
 * Clicking an unlocked rival starts a match against them; the match in
 * progress is kept untouched behind BACK TO MATCH.
 */
function drawLadderPanel(ctx, view) {
  const ladder = view.ladder;
  ctx.fillStyle = PANEL_BG;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = '#14b8a6'; ctx.lineWidth = 2; ctx.stroke();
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
    fitText(ctx, rival.name, r.x + 34, r.y + 15, 16.5, r.w - 132,
      locked ? DIM : INK, 'left', 900);
    fitText(ctx, `${rival.style} · ${ladder.tiers[rival.difficulty]}`,
      r.x + 34, r.y + 32, 11.5, r.w - 132, DIM, 'left', 700);
    const state = beaten ? 'BEATEN ✓' : isNext ? 'NEXT UP ▸' : locked ? 'LOCKED' : 'REMATCH ▸';
    text(ctx, state, r.x + r.w - 12, r.y + 14, 13,
      beaten ? '#5eead4' : isNext ? '#ffd166' : '#54677f', 'right', 900);
    text(ctx, `W ${rec.w}–L ${rec.l}`, r.x + r.w - 12, r.y + 31, 13,
      rec.w || rec.l ? INK : '#54677f', 'right', 800);
  });
  let y = PANEL.y + 56 + 6 * 47 + 10;
  fitText(ctx, ladder.next.cleared
    ? 'LADDER CLEARED — CHAMPION REMATCH'
    : `NEXT UP: ${ladder.next.rival.name} · ${ladder.next.rival.style}`,
    PANEL.x + 14, y, 14.5, PANEL.w - 28, '#ffd166', 'left', 900);
  // Blurb wraps instead of shrinking past legibility or clipping.
  wrapText(ctx, `${ladder.next.rival.blurb} Beat them to unlock the next skip.`,
    PANEL.x + 14, y + 21, PANEL.w - 28, 13, DIM);
  drawButton(ctx, rects.ladder_back, 'BACK TO MATCH', false);
  drawButton(ctx, rects.ladder_replay, 'GHOST REPLAY', false, '#14b8a6');
  drawButton(ctx, rects.ladder_drills, `DRILLS ★${view.drillStars ?? 0}`, false, '#ffd166');
}

function drawPanel(ctx, view) {
  if (view.drill) { drawDrillPanel(ctx, view); return; }
  if (view.ladder?.open) { drawLadderPanel(ctx, view); return; }
  const m = view.match;
  ctx.fillStyle = PANEL_BG;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, m.end > ENDS_IN_MATCH && m.phase !== 'matchDone'
    ? 'SCOREBOARD — EXTRA END' : 'SCOREBOARD — BY END',
    PANEL.x + 14, PANEL.y + 24, 17, DIM, 'left', 800);
  // End-by-end grid, curling style.
  const gx = PANEL.x + 52, gy = PANEL.y + 44, cw = 25.5, ch = 26;
  for (let e = 0; e < ENDS_IN_MATCH; e++) {
    const current = m.phase !== 'matchDone' && e === m.end - 1;
    ctx.fillStyle = current ? '#f59e0b' : '#1a2639';
    rr(ctx, gx + e * cw + 1, gy, cw - 2, 22, 4); ctx.fill();
    text(ctx, String(e + 1), gx + e * cw + cw / 2, gy + 11, 14, current ? '#14100a' : DIM, 'center', 800);
  }
  text(ctx, 'TOT', gx + ENDS_IN_MATCH * cw + 16, gy + 11, 13, DIM, 'center', 800);
  for (let team = 0; team < 2; team++) {
    const y = gy + 26 + team * (ch + 4);
    ctx.fillStyle = TEAMS[team].colour;
    ctx.beginPath(); ctx.arc(PANEL.x + 26, y + ch / 2, 11, 0, Math.PI * 2); ctx.fill();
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
    // Fitted total: a two-digit score shrinks, never spills the cell.
    fitText(ctx, String(totalScore(m, team)), gx + ENDS_IN_MATCH * cw + 17, y + ch / 2 + 1,
      19, 26, '#fff', 'center', 900);
  }
  // Stones remaining + hammer marker.
  let y = gy + 26 + 2 * (ch + 4) + 16;
  for (let team = 0; team < 2; team++) {
    text(ctx, TEAMS[team].name, PANEL.x + 14, y, 14, TEAMS[team].light, 'left', 800);
    if (m.hammer === team) text(ctx, 'HAMMER', PANEL.x + 88, y, 12, '#ffd166', 'left', 900);
    for (let i = 0; i < STONES_PER_END; i++) {
      const cx = PANEL.x + 168 + i * 14.5;
      ctx.fillStyle = i < STONES_PER_END - m.thrown[team] ? TEAMS[team].colour : '#26344a';
      ctx.beginPath(); ctx.arc(cx, y, 5.6, 0, Math.PI * 2); ctx.fill();
    }
    y += 23;
  }
  // Shot stone readout.
  ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(PANEL.x + 14, y - 6); ctx.lineTo(PANEL.x + PANEL.w - 14, y - 6); ctx.stroke();
  const shot = view.shotInfo;
  fitText(ctx, shot.headline, PANEL.x + 14, y + 10, 19, PANEL.w - 28, INK, 'left', 900);
  fitText(ctx, shot.detail, PANEL.x + 14, y + 33, 14.5, PANEL.w - 28, DIM, 'left', 600);
  // Commentary.
  y += 50;
  text(ctx, 'FROM THE SKIP', PANEL.x + 14, y, 13, DIM, 'left', 800);
  m.commentary.slice(0, 2).forEach((line, i) => {
    wrapText(ctx, line, PANEL.x + 14, y + 18 + i * 32, PANEL.w - 28, 13.5, i === 0 ? INK : DIM);
  });
  // Rival ladder card, then drills/replay and mode buttons.
  drawLadderCard(ctx, view, 418);
  const rects = uiRects();
  drawButton(ctx, rects.drills, `DRILLS ★${view.drillStars ?? 0}`, false, '#ffd166');
  drawButton(ctx, rects.replay, view.replayAvailable ? 'GHOST REPLAY' : 'REPLAY —', false, '#14b8a6');
  drawButton(ctx, rects.mode_ai, 'VS AI', m.mode === 'ai');
  drawButton(ctx, rects.mode_2p, '2 PLAYERS', m.mode === '2p');
  drawButton(ctx, rects.ladder, 'LADDER ▸', false, '#14b8a6');
  drawButton(ctx, rects.new_match, 'NEW MATCH', false);
}

function wrapText(ctx, str, x, y, maxWidth, size, colour) {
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

function drawButton(ctx, r, label, active, accent = '#f59e0b') {
  ctx.fillStyle = active ? accent : '#1a2639';
  rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
  ctx.strokeStyle = active ? accent : LINE; ctx.lineWidth = 1.5; ctx.stroke();
  fitText(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 16.5, r.w - 12, active ? '#171106' : INK, 'center', 800);
}

function drawControls(ctx, view) {
  const m = view.match;
  ctx.fillStyle = PANEL_BG;
  ctx.fillRect(0, 604, W, H - 604);
  ctx.fillStyle = LINE; ctx.fillRect(0, 604, W, 2);
  const rects = uiRects();
  const aiming = m.phase === 'aim' && view.humanTurn;
  const types = [['draw', 'DRAW'], ['guard', 'GUARD'], ['takeout', 'TAKEOUT'], ['peel', 'PEEL']];
  for (const [key, label] of types) {
    drawButton(ctx, rects['shot_' + key], label, view.aim.shotType === key && aiming);
  }
  drawButton(ctx, rects.turn, view.aim.spin > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', aiming, '#14b8a6');
  // Weight meter with named zones, like a skip calling weight.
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
  // Zone labels last, so the marker never strikes through a word.
  for (const [a, b, , label] of zones) {
    const lx = r.x + 6 + (a + b) / 2 * (r.w - 12);
    text(ctx, label, lx + 1, r.y + 13.5, 11.5, 'rgba(0,0,0,0.65)', 'center', 800);
    text(ctx, label, lx, r.y + 12.5, 11.5, 'rgba(255,255,255,0.95)', 'center', 800);
  }
  text(ctx, `WEIGHT ${Math.round(view.aim.weight * 100)}% · ${view.aim.speed.toFixed(1)} m/s`,
    r.x + r.w / 2, r.y + 37, 14, INK, 'center', 800);
  // Release / sweep big button.
  const rel = rects.release;
  if (m.phase === 'sliding') {
    ctx.fillStyle = view.sweeping ? '#ffd166' : '#b45309';
    rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    text(ctx, view.sweeping ? 'SWEEPING! HURRY HARD!' : 'HOLD TO SWEEP (SPACE)',
      rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, 21, '#171106', 'center', 900);
  } else if (view.ladder?.open) {
    ctx.fillStyle = '#14b8a6';
    rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    text(ctx, 'CHOOSE YOUR RIVAL ▸', rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, 21, '#04211d', 'center', 900);
  } else if (m.phase === 'aim' && view.humanTurn) {
    ctx.fillStyle = view.drill ? '#ffd166' : TEAMS[currentTeam(m) ?? 0].colour;
    rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    text(ctx, view.drill ? 'THROW THE CALLED SHOT' : 'RELEASE THE STONE',
      rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, view.drill ? 21 : 23, '#171106', 'center', 900);
  } else if ((m.phase === 'endDone' || m.phase === 'matchDone') && view.banner) {
    // The result owns the big button too: AMBER SCORES 3 / TEAL WINS 6—5.
    ctx.fillStyle = view.banner.colour;
    rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    fitText(ctx, view.banner.title, rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, 24,
      rel.w - 24, '#171106', 'center', 900);
  } else {
    ctx.fillStyle = '#1a2639'; rr(ctx, rel.x, rel.y, rel.w, rel.h, 12); ctx.fill();
    const label = m.phase === 'matchDone' ? 'MATCH COMPLETE'
      : m.phase === 'endDone' ? 'END COMPLETE' : `${TEAMS[currentTeam(m) ?? 1].name} TO THROW…`;
    text(ctx, label, rel.x + rel.w / 2, rel.y + rel.h / 2 + 1, 20, DIM, 'center', 900);
  }
  text(ctx, 'MOUSE aim · A/D line · W/S weight · Q/E turn · SPACE sweep · L ladder · G drills · P replay',
    16, 688, 13.5, '#66788f', 'left', 600);
  if (view.drill) {
    fitText(ctx, view.drill.drill.call, 1264, 688, 14, 520, '#ffd166', 'right', 700);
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
}

/**
 * Moment banner as a small chip in the top-left corner of the viewport.
 * It never covers the house: the stones and rings stay fully visible.
 */
function drawBanner(ctx, view) {
  if (!view.banner) return;
  const { title, sub, colour } = view.banner;
  const x = VIEW.x + 12, y = VIEW.y + 12;
  ctx.font = `900 21px ${FONT}`;
  const titleW = ctx.measureText(title).width;
  ctx.font = `700 14px ${FONT}`;
  const subW = ctx.measureText(sub).width;
  const w = Math.min(372, Math.max(titleW, subW) + 44);
  const h = sub ? 62 : 42;
  ctx.fillStyle = 'rgba(8,12,20,0.9)';
  rr(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = colour;
  rr(ctx, x, y, 9, h, 4); ctx.fill();
  fitText(ctx, title, x + 20, y + (sub ? 21 : h / 2 + 1), 21, w - 32, '#ffffff', 'left', 900);
  if (sub) fitText(ctx, sub, x + 20, y + 45, 14, w - 32, '#fcd34d', 'left', 700);
}

/** Expanding impact ring at the point of granite contact. */
function drawImpact(ctx, cam, impact) {
  if (!impact) return;
  const [x, y] = worldToScreen(cam, impact.x, impact.y);
  const age = Math.min(1, Math.max(0, impact.age ?? 0.2));
  const r = (0.22 + age * 0.85) * cam.scale;
  ctx.strokeStyle = `rgba(255,209,102,${0.95 - age * 0.55})`;
  ctx.lineWidth = Math.max(2.5, cam.scale * 0.045);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.9 - age * 0.5})`;
  ctx.lineWidth = Math.max(1.6, cam.scale * 0.026);
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  // Short radial ticks, like ice spray frozen at contact.
  ctx.strokeStyle = `rgba(255,209,102,${0.85 - age * 0.45})`;
  ctx.lineWidth = Math.max(2, cam.scale * 0.03); ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08);
    ctx.lineTo(x + Math.cos(a) * r * 1.34, y + Math.sin(a) * r * 1.34);
    ctx.stroke();
  }
}

/** Draw one full frame. `view` is assembled by main.js each tick. */
export function drawFrame(ctx, view) {
  const cam = view.camera;
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14); ctx.clip();
  drawCrowd(ctx, cam, view.time);
  drawBoards(ctx, cam);
  drawSheet(ctx, cam);
  drawTrail(ctx, cam, view.trail);
  drawDrillTarget(ctx, cam, view);
  // Prediction hides while the ghost plays, so the replay lane reads clean.
  if (view.match.phase === 'aim' && view.humanTurn && !view.ghost) drawPrediction(ctx, cam, view);
  // Replay ghost of the previous stone's polished lane while aiming.
  if (view.replayTrail && view.replayTrail.length > 1 && view.match.phase === 'aim') {
    drawTrail(ctx, cam, view.replayTrail, true);
  }
  if (view.ghostPath && view.ghostPath.length > 1) drawTrail(ctx, cam, view.ghostPath, true);
  const counting = new Set(view.countingIds ?? []);
  const sorted = [...view.match.stones].filter((s) => !s.out)
    .sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, cam, s, view.time, counting.has(s.id));
  // Thrower at the hack while aiming; sweepers ride the delivered stone.
  if (view.match.phase === 'aim') {
    const team = TEAMS[currentTeam(view.match) ?? 0];
    const [tx, ty] = worldToScreen(cam, SHEET.hackX - 0.55, (view.aim.aimY ?? 0) * 0.12);
    drawFigure(ctx, tx, ty, Math.max(21, cam.scale * 0.5), team.colour, team.dark, 1, null, 0.4, false, view.time);
    const preview = {
      id: 9999, team: currentTeam(view.match) ?? 0,
      x: SHEET.hackX, y: (view.aim.aimY ?? 0) * 0.12, angle: view.aim.spin * 0.6,
    };
    drawStone(ctx, cam, preview, view.time);
  }
  if (view.delivered && view.match.phase === 'sliding') {
    drawSweepers(ctx, cam, view.delivered, view.sweeping, view.time);
  }
  drawGhostReplay(ctx, cam, view);
  drawImpact(ctx, cam, view.impact);
  drawParticles(ctx, cam, view.particles);
  ctx.restore();
  rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
  drawPiP(ctx, view);
  drawBanner(ctx, view);
  drawTopBar(ctx, view);
  drawPanel(ctx, view);
  drawControls(ctx, view);
  void distToButton; void inHouse;
}
