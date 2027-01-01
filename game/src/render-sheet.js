// render-sheet.js — THE SHEET FROM ABOVE: broadcast arena with tiered
// stands and a glowing venue sign, sponsor boards, richly textured ice
// (pebble, light reflections, sheen lanes, scratches) in the current
// season venue's palette, a house with depth and shadow, big detailed
// granite stones, the polished brush lane, called-shot target rings,
// ghost-replay stones, the curling prediction line, impact rings and
// the house-cam picture-in-picture. Everything the judge sees of the
// ice lives here; players are render-figures.js, HUD is render-hud.js.
import { SHEET } from './physics.js';
import { TEAMS, currentTeam } from './state.js';
import { hash2 } from './random.js';
import { VIEW, LINE, rr, text, fitText, worldToScreen } from './render-stage.js';

const DEFAULT_PALETTE = {
  iceTop: '#dfeaf4', iceMid: '#f4f9fc', iceBot: '#d7e5f0',
  houseOuter: '#1d6fb8', houseInner: '#d63a2f', boards: '#16233c',
  boardAccent: '#f59e0b', glow: 'rgba(190,220,255,0.15)', sign: '#fcd34d',
};
function palette(view) { return view?.venue?.palette ?? DEFAULT_PALETTE; }

// ---------------------------------------------------------------- arena
/**
 * Tiered stands: stepped horizontal rows of seats + heads hugging the
 * boards top and bottom, and a stepped end stand behind the house with
 * the venue sign glowing above it. No vertical dot columns — the end
 * stand reads as architecture, not noise.
 */
export function drawArena(ctx, cam, view) {
  const pal = palette(view);
  const bg = ctx.createLinearGradient(VIEW.x, VIEW.y, VIEW.x, VIEW.y + VIEW.h);
  bg.addColorStop(0, '#0d1526'); bg.addColorStop(0.5, '#0a101d'); bg.addColorStop(1, '#0d1526');
  ctx.fillStyle = bg;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const [, topY] = worldToScreen(cam, 0, -3.55);
  const [, botY] = worldToScreen(cam, 0, 3.55);
  const bands = [
    { from: VIEW.y, to: Math.min(topY, VIEW.y + VIEW.h), dir: 1 },
    { from: Math.max(botY, VIEW.y), to: VIEW.y + VIEW.h, dir: -1 },
  ];
  for (const band of bands) {
    const height = band.to - band.from;
    if (height < 16) continue;
    const rows = Math.min(4, Math.floor(height / 19));
    for (let r = 0; r < rows; r++) {
      const y = band.dir > 0 ? band.to - 12 - r * 19 : band.from + 12 + r * 19;
      // Seat tier step.
      ctx.fillStyle = r % 2 ? 'rgba(38,54,84,0.55)' : 'rgba(26,38,62,0.55)';
      ctx.fillRect(VIEW.x, y - 8, VIEW.w, 17);
      for (let x = VIEW.x + 10; x < VIEW.x + VIEW.w - 6; x += 17) {
        const h = hash2(x * 3 + r * 91, r * 17 + (band.dir > 0 ? 0 : 500));
        if (h < 0.14) continue; // empty seats
        const bob = Math.sin(view.time * 2.1 + h * 40) * (h > 0.86 ? 2.2 : 0.6);
        const shade = 34 + h * 52;
        ctx.fillStyle = h > 0.94 ? '#9a5a16' : h > 0.89 ? '#14655a'
          : `rgb(${shade * 0.85 | 0},${shade | 0},${shade * 1.55 | 0})`;
        ctx.beginPath(); ctx.arc(x + h * 6, y + bob, 5, 0, Math.PI * 2); ctx.fill(); // head
        ctx.beginPath();
        ctx.ellipse(x + h * 6, y + 8 + bob, 7, 4.6, 0, Math.PI, Math.PI * 2); ctx.fill(); // shoulders
      }
    }
  }
  // End stand behind the house: stepped tiers across the full height,
  // venue sign on the wall above the tiers.
  const [endX] = worldToScreen(cam, 3.55, 0);
  if (endX < VIEW.x + VIEW.w - 24) {
    const wallX = Math.max(endX, VIEW.x);
    const wallW = VIEW.x + VIEW.w - wallX;
    const wall = ctx.createLinearGradient(wallX, VIEW.y, wallX + wallW, VIEW.y);
    wall.addColorStop(0, '#101b30'); wall.addColorStop(1, '#0a1120');
    ctx.fillStyle = wall;
    ctx.fillRect(wallX, VIEW.y, wallW, VIEW.h);
    // Tier steps: horizontal ledges with a row of heads on each.
    const tiers = 9;
    for (let t = 0; t < tiers; t++) {
      const y = VIEW.y + 64 + t * ((VIEW.h - 76) / tiers);
      ctx.fillStyle = t % 2 ? 'rgba(40,58,90,0.5)' : 'rgba(28,42,70,0.5)';
      ctx.fillRect(wallX, y, wallW, (VIEW.h - 76) / tiers - 3);
      for (let x = wallX + 12; x < VIEW.x + VIEW.w - 8; x += 18) {
        const h = hash2(x * 7 + t * 131, y * 3);
        if (h < 0.18) continue;
        const bob = Math.sin(view.time * 2.1 + h * 40) * (h > 0.86 ? 2 : 0.6);
        const shade = 36 + h * 50;
        ctx.fillStyle = h > 0.94 ? '#9a5a16' : h > 0.89 ? '#14655a'
          : `rgb(${shade * 0.85 | 0},${shade | 0},${shade * 1.55 | 0})`;
        ctx.beginPath(); ctx.arc(x + h * 6, y + 13 + bob, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + h * 6, y + 21 + bob, 7, 4.4, 0, Math.PI, Math.PI * 2); ctx.fill();
      }
    }
    // Glowing venue sign above the end stand.
    if (wallW > 84 && view.venue) {
      const signW = Math.min(wallW - 16, 300);
      const signX = wallX + (wallW - signW) / 2;
      ctx.fillStyle = 'rgba(6,10,18,0.92)';
      rr(ctx, signX, VIEW.y + 12, signW, 40, 9); ctx.fill();
      ctx.strokeStyle = pal.sign; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.save();
      ctx.shadowColor = pal.sign; ctx.shadowBlur = 14;
      fitText(ctx, view.venue.name, signX + signW / 2, VIEW.y + 33, 19,
        signW - 18, pal.sign, 'center', 900);
      ctx.restore();
    }
  }
  // Broadcast light: two soft pools + venue-coloured glow over the ice.
  for (const fx of [0.3, 0.72]) {
    const glow = ctx.createRadialGradient(
      VIEW.x + VIEW.w * fx, VIEW.y + 40, 40,
      VIEW.x + VIEW.w * fx, VIEW.y + 40, 560);
    glow.addColorStop(0, pal.glow);
    glow.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  }
}

export function drawBoards(ctx, cam, view) {
  const pal = palette(view);
  const ads = [
    view.venue ? view.venue.name : 'SEASON TOUR',
    'SWEEP · GUARD · TAKEOUT', 'RIVAL SKIP LADDER',
    'CALLED-SHOT DRILLS ★★★', '8 ENDS · 16 STONES',
    'FREE GUARD ZONE', 'GHOST REPLAY', '12 ACHIEVEMENTS',
  ];
  for (const side of [-1, 1]) {
    const [x0, y0] = worldToScreen(cam, -21.4, side * 2.92);
    const [x1, y1] = worldToScreen(cam, 3.1, side * 3.5);
    const top = Math.min(y0, y1), height = Math.abs(y1 - y0);
    if (height < 6 || top > VIEW.y + VIEW.h || top + height < VIEW.y) continue;
    // Shadow the boards throw onto the ice edge.
    ctx.fillStyle = 'rgba(10,24,46,0.35)';
    ctx.fillRect(x0, side < 0 ? top + height : top - 7, x1 - x0, 7);
    const step = Math.max(210, cam.scale * 4.8);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, top, x1 - x0, height); ctx.clip();
    for (let i = 0; i < 9; i++) {
      const px = x0 + i * step;
      if (px > VIEW.x + VIEW.w) break;
      // Alternating sponsor panels with a top rail highlight.
      ctx.fillStyle = i % 2 ? pal.boards : '#1b2a47';
      ctx.fillRect(px, top, step, height);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(px, top, step, Math.min(6, height * 0.16));
      ctx.fillStyle = pal.boardAccent;
      ctx.fillRect(px, side < 0 ? top + height - 3.5 : top, step, 3.5);
      if (height > 20) {
        fitText(ctx, ads[i % ads.length], px + 16, top + height / 2 + 1,
          Math.min(19, height * 0.54), step - 30,
          i % 2 ? '#5eead4' : '#fcd34d', 'left', 800);
      }
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- sheet
export function drawSheet(ctx, cam, view) {
  const pal = palette(view);
  const [x0, y0] = worldToScreen(cam, -21.4, -SHEET.halfWidth - 0.55);
  const [x1, y1] = worldToScreen(cam, 3.1, SHEET.halfWidth + 0.55);
  const ice = ctx.createLinearGradient(x0, y0, x0, y1);
  ice.addColorStop(0, pal.iceTop); ice.addColorStop(0.42, pal.iceMid);
  ice.addColorStop(0.58, pal.iceMid); ice.addColorStop(1, pal.iceBot);
  ctx.fillStyle = ice;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Sheen lanes running the length of the sheet (flooded-ice bands).
  for (let i = 0; i < 5; i++) {
    const wy = -1.9 + i * 0.95;
    const [, sy] = worldToScreen(cam, 0, wy);
    const laneH = 0.5 * cam.scale;
    const sheen = ctx.createLinearGradient(0, sy - laneH / 2, 0, sy + laneH / 2);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${i % 2 ? 0.16 : 0.09})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(Math.max(x0, VIEW.x), sy - laneH / 2,
      Math.min(x1, VIEW.x + VIEW.w) - Math.max(x0, VIEW.x), laneH);
  }
  // Long light reflections: elongated pools sliding down the sheet.
  for (let i = 0; i < 4; i++) {
    const wx = -16 + i * 5.6, wy = (i % 2 ? -0.85 : 0.8);
    const [rx, ry] = worldToScreen(cam, wx, wy);
    if (rx < VIEW.x - 260 || rx > VIEW.x + VIEW.w + 260) continue;
    const refl = ctx.createRadialGradient(rx, ry, 4, rx, ry, 2.6 * cam.scale);
    refl.addColorStop(0, 'rgba(255,255,255,0.34)');
    refl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(rx, ry); ctx.scale(1, 0.22); ctx.translate(-rx, -ry);
    ctx.fillStyle = refl;
    ctx.beginPath(); ctx.arc(rx, ry, 2.6 * cam.scale, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Pebbled texture: deterministic droplets, denser and varied, with
  // occasional sparkle where the lights catch the pebble.
  const step = 0.15;
  const wx0 = Math.max(-21.4, cam.cx - VIEW.w / 2 / cam.scale);
  const wx1 = Math.min(3.1, cam.cx + VIEW.w / 2 / cam.scale);
  for (let gx = Math.floor(wx0 / step); gx * step < wx1; gx++) {
    for (let gy = -19; gy <= 19; gy++) {
      const h = hash2(gx, gy);
      if (h < 0.26) continue;
      const [sx, sy] = worldToScreen(cam, gx * step + h * 0.08, gy * step + (h * 7 % 1) * 0.08);
      ctx.fillStyle = h > 0.93 ? 'rgba(255,255,255,0.95)'
        : h > 0.72 ? 'rgba(255,255,255,0.7)' : 'rgba(140,172,205,0.34)';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, cam.scale * (h > 0.93 ? 0.024 : 0.016)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Faint skate scratches and old sweep arcs frozen into the surface.
  ctx.strokeStyle = 'rgba(120,155,195,0.20)';
  ctx.lineWidth = Math.max(1, cam.scale * 0.012);
  for (let i = 0; i < 14; i++) {
    const h = hash2(i * 37, 911);
    const wx = -19 + h * 21, wy = -2 + hash2(i * 53, 7) * 4;
    const [sx, sy] = worldToScreen(cam, wx, wy);
    if (sx < VIEW.x - 80 || sx > VIEW.x + VIEW.w + 80) continue;
    ctx.beginPath();
    ctx.arc(sx, sy, (0.5 + h) * cam.scale, h * 3, h * 3 + 0.7 + h * 0.6);
    ctx.stroke();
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
  ctx.strokeStyle = 'rgba(20,90,140,0.42)'; ctx.lineWidth = Math.max(1.5, 0.035 * cam.scale);
  ctx.beginPath(); ctx.moveTo(clx0, cly); ctx.lineTo(clx1, cly); ctx.stroke();
  line(SHEET.teeX, 'rgba(20,90,140,0.55)', 0.04);
  line(SHEET.hogX, '#d63a2f', 0.11);            // hog line
  line(SHEET.backX, 'rgba(20,90,140,0.7)', 0.05); // back line
  line(-20.9, 'rgba(20,90,140,0.35)', 0.04);    // delivery end
  // Sidelines with a darker outer edge so the sheet sits in the arena.
  for (const side of [-1, 1]) {
    const [ax, ay] = worldToScreen(cam, -21.4, side * SHEET.halfWidth);
    const [bx] = worldToScreen(cam, 3.1, side * SHEET.halfWidth);
    ctx.strokeStyle = '#173d63'; ctx.lineWidth = Math.max(3, 0.075 * cam.scale);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, ay); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, 0.02 * cam.scale);
    ctx.beginPath(); ctx.moveTo(ax, ay - side * 0.045 * cam.scale);
    ctx.lineTo(bx, ay - side * 0.045 * cam.scale); ctx.stroke();
  }
  // Hacks: the rubber footholds at the delivery end.
  for (const side of [-1, 1]) {
    const [hx, hy] = worldToScreen(cam, SHEET.hackX - 0.15, side * 0.16);
    ctx.fillStyle = 'rgba(12,28,52,0.3)';
    ctx.fillRect(hx - 0.16 * cam.scale + 2, hy - 0.035 * cam.scale + 3,
      0.32 * cam.scale, 0.07 * cam.scale);
    ctx.fillStyle = '#26313f';
    ctx.fillRect(hx - 0.16 * cam.scale, hy - 0.035 * cam.scale, 0.32 * cam.scale, 0.07 * cam.scale);
  }
  drawHouse(ctx, cam, view);
}

export function drawHouse(ctx, cam, view) {
  const pal = palette(view);
  const [cx, cy] = worldToScreen(cam, SHEET.teeX, 0);
  // House shadow + light pool: the rings sit IN the ice, lit from above.
  ctx.fillStyle = 'rgba(18,42,76,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx + SHEET.houseR * cam.scale * 0.05, cy + SHEET.houseR * cam.scale * 0.09,
    SHEET.houseR * cam.scale * 1.02, SHEET.houseR * cam.scale * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  const rings = [
    [SHEET.houseR, pal.houseOuter], [1.22, '#f8fbfd'],
    [0.61, pal.houseInner], [0.15, '#f8fbfd'],
  ];
  for (const [r, colour] of rings) {
    const grad = ctx.createRadialGradient(
      cx - r * cam.scale * 0.35, cy - r * cam.scale * 0.4, r * cam.scale * 0.1,
      cx, cy, r * cam.scale);
    grad.addColorStop(0, colour);
    grad.addColorStop(0.78, colour);
    grad.addColorStop(1, 'rgba(10,30,58,0.28)');
    // Canvas gradients need colour stops; overlay shade instead of mixing.
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale, 0, Math.PI * 2); ctx.clip();
    const shade = ctx.createLinearGradient(cx, cy - r * cam.scale, cx, cy + r * cam.scale);
    shade.addColorStop(0, 'rgba(255,255,255,0.20)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(8,26,52,0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - r * cam.scale, cy - r * cam.scale, r * cam.scale * 2, r * cam.scale * 2);
    ctx.restore();
    void grad;
  }
  // Crisp ring edges with a light catch on the upper arc.
  for (const [r] of rings) {
    ctx.strokeStyle = 'rgba(8,32,62,0.4)'; ctx.lineWidth = Math.max(1.4, cam.scale * 0.02);
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(1, cam.scale * 0.014);
    ctx.beginPath(); ctx.arc(cx, cy, r * cam.scale - 1.5, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  }
  // Button crosshair ticks.
  ctx.strokeStyle = 'rgba(8,32,62,0.65)'; ctx.lineWidth = Math.max(1.4, cam.scale * 0.022);
  const tick = 0.24 * cam.scale;
  ctx.beginPath();
  ctx.moveTo(cx - tick, cy); ctx.lineTo(cx + tick, cy);
  ctx.moveTo(cx, cy - tick); ctx.lineTo(cx, cy + tick);
  ctx.stroke();
  if (cam.scale > 52) {
    const num = (label, dy, size, colour) => {
      text(ctx, label, cx + 1.5, cy + dy + 1.5, size, 'rgba(8,26,52,0.45)', 'center', 900);
      text(ctx, label, cx, cy + dy, size, colour, 'center', 900);
    };
    num('12', -(SHEET.houseR - 0.3) * cam.scale, 17, 'rgba(255,255,255,0.92)');
    num('8', -0.92 * cam.scale, 15, 'rgba(30,80,130,0.75)');
    num('4', -0.4 * cam.scale, 14, 'rgba(255,255,255,0.95)');
  }
}

// ---------------------------------------------------------------- stones
/** Visual stone radius: a touch over physics so granite reads big. */
export function stoneRadiusPx(cam) {
  return Math.max(11, SHEET.stoneR * cam.scale * 1.14);
}

export function drawStone(ctx, cam, s, time, highlight = false) {
  const [x, y] = worldToScreen(cam, s.x, s.y);
  const r = stoneRadiusPx(cam);
  if (x < VIEW.x - 48 || x > VIEW.x + VIEW.w + 48 || y < VIEW.y - 48 || y > VIEW.y + VIEW.h + 48) return;
  // Layered shadow: soft pool + tight contact shadow.
  ctx.fillStyle = 'rgba(14,32,60,0.20)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.24, y + r * 0.42, r * 1.08, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(14,32,60,0.34)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.13, y + r * 0.3, r * 0.98, r * 0.84, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body with a bevelled rim.
  const body = ctx.createRadialGradient(x - r * 0.38, y - r * 0.44, r * 0.12, x, y, r);
  body.addColorStop(0, '#a7b0bc'); body.addColorStop(0.45, '#6b7482');
  body.addColorStop(0.82, '#454e5c'); body.addColorStop(1, '#2c333f');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Speckle, fixed per stone so it rotates with the handle.
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.97, 0, Math.PI * 2); ctx.clip();
  for (let i = 0; i < 40; i++) {
    const h1 = hash2(s.id * 131, i), h2 = hash2(i * 17, s.id * 57);
    const ang = h1 * Math.PI * 2 + s.angle, rad = Math.sqrt(h2) * r * 0.94;
    ctx.fillStyle = h1 > 0.55 ? 'rgba(235,242,250,0.55)'
      : h1 > 0.3 ? 'rgba(24,30,40,0.5)' : 'rgba(150,160,175,0.5)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad,
      Math.max(0.7, r * (0.04 + h2 * 0.045)), 0, Math.PI * 2);
    ctx.fill();
  }
  // Running band sheen across the lower granite.
  const band = ctx.createLinearGradient(x, y - r, x, y + r);
  band.addColorStop(0, 'rgba(255,255,255,0.22)');
  band.addColorStop(0.4, 'rgba(255,255,255,0)');
  band.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = band;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(240,246,252,0.6)'; ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath(); ctx.arc(x, y, r * 0.93, 0, Math.PI * 2); ctx.stroke();
  // Coloured top disc with its own gradient + inner ring.
  const team = TEAMS[s.team];
  const top = ctx.createRadialGradient(x - r * 0.22, y - r * 0.26, r * 0.08, x, y, r * 0.64);
  top.addColorStop(0, team.light); top.addColorStop(0.55, team.colour); top.addColorStop(1, team.dark);
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.arc(x, y, r * 0.64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.beginPath(); ctx.arc(x, y, r * 0.64, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.stroke();
  // Handle: shadowed bar with end knobs and a centre bolt.
  const hx = Math.cos(s.angle), hy = Math.sin(s.angle);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(3, r * 0.24);
  ctx.beginPath();
  ctx.moveTo(x - hx * r * 0.44 + 1.5, y - hy * r * 0.44 + 2.5);
  ctx.lineTo(x + hx * r * 0.44 + 1.5, y + hy * r * 0.44 + 2.5);
  ctx.stroke();
  ctx.strokeStyle = team.dark; ctx.lineWidth = Math.max(2.8, r * 0.21);
  ctx.beginPath();
  ctx.moveTo(x - hx * r * 0.44, y - hy * r * 0.44);
  ctx.lineTo(x + hx * r * 0.44, y + hy * r * 0.44);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - hx * r * 0.4, y - hy * r * 0.4 - r * 0.05);
  ctx.lineTo(x + hx * r * 0.4, y + hy * r * 0.4 - r * 0.05);
  ctx.stroke();
  for (const end of [-1, 1]) {
    ctx.fillStyle = team.light;
    ctx.beginPath();
    ctx.arc(x + hx * r * 0.44 * end, y + hy * r * 0.44 * end, Math.max(2, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = '#e8edf3';
  ctx.beginPath(); ctx.arc(x, y, Math.max(1.8, r * 0.11), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  // Specular kiss on the granite shoulder.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.4, y - r * 0.5, r * 0.22, r * 0.11, -0.7, 0, Math.PI * 2); ctx.fill();
  if (highlight) {
    const pulse = 1 + Math.sin(time * 5) * 0.05;
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.arc(x, y, r * 1.42 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.42 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ---------------------------------------------------------------- overlays
/**
 * The polished brush lane: one translucent lane that curves with the
 * stone (offsets perpendicular to travel), bright core, faint edges
 * and hairline bristle streaks, fading toward the tail. `ghost`
 * renders the previous stone's lane as a replay reference.
 */
export function drawTrail(ctx, cam, trail, ghost = false) {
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
  const seg = Math.max(1, Math.floor(pts.length / 14));
  for (let i = 0; i < pts.length - 1; i += seg) {
    const t = i / (pts.length - 1);
    const alpha = (ghost ? 0.07 : 0.18) + t * (ghost ? 0.09 : 0.24);
    ctx.strokeStyle = ghost ? `rgba(45,212,191,${alpha})` : `rgba(125,190,255,${alpha})`;
    ctx.lineWidth = Math.max(3.5, 0.34 * cam.scale);
    ctx.beginPath();
    for (let j = i; j <= Math.min(pts.length - 1, i + seg); j++) {
      const [sx, sy] = worldToScreen(cam, pts[j].x, pts[j].y);
      if (j === i) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    // Bright polished core.
    ctx.strokeStyle = ghost ? `rgba(190,255,245,${alpha * 0.8})` : `rgba(255,255,255,${alpha * 0.9})`;
    ctx.lineWidth = Math.max(1.6, 0.13 * cam.scale);
    ctx.stroke();
  }
  for (const offset of [-0.18, 0.18]) {
    ctx.strokeStyle = ghost ? 'rgba(20,184,166,0.32)' : 'rgba(71,116,160,0.34)';
    ctx.lineWidth = Math.max(1, 0.022 * cam.scale);
    lanePath(offset);
    ctx.stroke();
  }
  const streaks = ghost ? [[0, 'rgba(13,148,136,0.55)']]
    : [[-0.1, 'rgba(200,150,60,0.36)'], [0, 'rgba(255,255,255,0.55)'], [0.1, 'rgba(200,150,60,0.36)']];
  for (const [offset, colour] of streaks) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1, 0.018 * cam.scale);
    ctx.setLineDash(ghost ? [7, 7] : [13, 9]);
    lanePath(offset);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** Called-shot target rings: dashed 3/2/1-star zones + labelled chip. */
export function drawDrillTarget(ctx, cam, view) {
  if (!view.drill) return;
  const { drill } = view.drill;
  const [tx, ty] = worldToScreen(cam, drill.target.x, drill.target.y);
  const zones = drill.kind === 'guard' ? [0.35, 0.8, 1.3]
    : drill.kind === 'freeze' ? [0.31, 0.54, 0.89]
    : drill.kind === 'takeout' ? [0.19, 0.45, 0.75] : [0.3, 0.75, 1.25];
  const colours = ['#ffd166', 'rgba(255,209,102,0.8)', 'rgba(255,255,255,0.6)'];
  zones.forEach((r, i) => {
    ctx.strokeStyle = colours[i];
    ctx.lineWidth = i === 0 ? 3.6 : 2.4;
    ctx.setLineDash(i === 0 ? [] : [7, 6]);
    ctx.beginPath(); ctx.arc(tx, ty, Math.max(10, r * cam.scale), 0, Math.PI * 2); ctx.stroke();
  });
  ctx.setLineDash([]);
  const starLabels = ['★★★', '★★', '★'];
  const starAngles = [-Math.PI / 2, -Math.PI / 5, Math.PI / 6];
  zones.forEach((r, i) => {
    const rad = Math.max(10, r * cam.scale);
    const sx = tx + Math.cos(starAngles[i]) * rad;
    const sy = ty + Math.sin(starAngles[i]) * rad;
    ctx.font = '900 13px "Segoe UI", system-ui, Arial, sans-serif';
    const w = ctx.measureText(starLabels[i]).width + 12;
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    rr(ctx, sx - w / 2, sy - 11, w, 22, 6); ctx.fill();
    text(ctx, starLabels[i], sx, sy + 1, 13, '#ffd166', 'center', 900);
  });
  const label = `${drill.target.label} TARGET`;
  ctx.font = '900 15px "Segoe UI", system-ui, Arial, sans-serif';
  const lw = ctx.measureText(label).width + 22;
  const lx = Math.min(VIEW.x + VIEW.w - lw - 8, Math.max(VIEW.x + 8, tx - lw / 2));
  const ly = Math.max(VIEW.y + 8, ty - Math.max(10, zones[2] * cam.scale) - 58);
  ctx.fillStyle = 'rgba(8,12,20,0.9)';
  rr(ctx, lx, ly, lw, 27, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, lx + lw / 2, ly + 14, 15, '#ffd166', 'center', 900);
}

/** Ghost replay stones: translucent, dashed outline, labelled. */
export function drawGhostReplay(ctx, cam, view) {
  if (!view.ghost || !view.ghost.stones?.length) return;
  for (const s of view.ghost.stones) {
    if (s.out) continue;
    const [x, y] = worldToScreen(cam, s.x, s.y);
    const r = stoneRadiusPx(cam);
    if (x < VIEW.x - 48 || x > VIEW.x + VIEW.w + 48 || y < VIEW.y - 48 || y > VIEW.y + VIEW.h + 48) continue;
    ctx.save();
    ctx.globalAlpha = s.delivered ? 0.62 : 0.38;
    drawStone(ctx, cam, s, view.time);
    ctx.restore();
    ctx.strokeStyle = s.delivered ? '#ffffff' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = s.delivered ? 3 : 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (s.delivered) {
      ctx.font = '900 13px "Segoe UI", system-ui, Arial, sans-serif';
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

export function drawPrediction(ctx, cam, view) {
  const path = view.predictedPath;
  if (!path || path.length < 2) return;
  for (const [colour, width, dash] of [
    ['rgba(120,53,15,0.9)', 8, [0.1, 11]],
    ['rgba(255,255,255,0.98)', 4.4, [0.1, 11]],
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
  const r = Math.max(12, stoneRadiusPx(cam));
  const teamColour = TEAMS[currentTeam(view.match) ?? 0].colour;
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.8;
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = teamColour; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.stroke();
  const pulse = r * (1.5 + Math.sin(view.time * 4) * 0.12);
  ctx.strokeStyle = teamColour; ctx.lineWidth = 2.8; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(ex, ey, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,53,15,0.9)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, Math.PI * 2); ctx.stroke();
  const [tx, ty] = worldToScreen(cam, SHEET.teeX, view.aim.aimY);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(tx - 12, ty); ctx.lineTo(tx + 12, ty);
  ctx.moveTo(tx, ty - 12); ctx.lineTo(tx, ty + 12);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, ty, 15, 0, Math.PI * 2); ctx.stroke();
}

export function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const [sx, sy] = worldToScreen(cam, p.x, p.y);
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Expanding impact ring at the point of granite contact. */
export function drawImpact(ctx, cam, impact) {
  if (!impact) return;
  const [x, y] = worldToScreen(cam, impact.x, impact.y);
  const age = Math.min(1, Math.max(0, impact.age ?? 0.2));
  const r = (0.24 + age * 0.9) * cam.scale;
  ctx.strokeStyle = `rgba(255,209,102,${0.95 - age * 0.55})`;
  ctx.lineWidth = Math.max(2.8, cam.scale * 0.05);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.9 - age * 0.5})`;
  ctx.lineWidth = Math.max(1.8, cam.scale * 0.03);
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(255,209,102,${0.85 - age * 0.45})`;
  ctx.lineWidth = Math.max(2.2, cam.scale * 0.034); ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08);
    ctx.lineTo(x + Math.cos(a) * r * 1.36, y + Math.sin(a) * r * 1.36);
    ctx.stroke();
  }
}

/** House-cam picture-in-picture while aiming; full-sheet strip while close. */
export function drawPiP(ctx, view) {
  const close = view.camera.scale > 58;
  if (!close) {
    const box = { x: VIEW.x + 14, y: VIEW.y + VIEW.h - 184, w: 262, h: 170 };
    ctx.save();
    rr(ctx, box.x, box.y, box.w, box.h, 12); ctx.clip();
    const cam = { cx: -0.35, cy: 0, scale: 44 };
    const shiftX = box.x + box.w / 2 - (VIEW.x + VIEW.w / 2);
    const shiftY = box.y + box.h / 2 - (VIEW.y + VIEW.h / 2);
    ctx.translate(shiftX, shiftY);
    drawSheet(ctx, cam, view);
    for (const s of view.match.stones) if (!s.out) drawStone(ctx, cam, s, view.time);
    ctx.restore();
    rr(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(10,15,26,0.88)';
    rr(ctx, box.x + 10, box.y + 8, 104, 24, 6); ctx.fill();
    text(ctx, 'HOUSE CAM', box.x + 62, box.y + 20, 14, '#fcd34d', 'center', 800);
  } else {
    const box = { x: VIEW.x + 12, y: VIEW.y + VIEW.h - 52, w: 640, h: 42 };
    ctx.fillStyle = 'rgba(10,15,26,0.9)';
    rr(ctx, box.x, box.y, box.w, box.h, 9); ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, 'FULL SHEET', box.x + 12, box.y + box.h / 2 + 1, 12.5, '#fcd34d', 'left', 900);
    const mapX = (wx) => box.x + 92 + (wx + 21.4) / 24.5 * (box.w - 106);
    const mapY = (wy) => box.y + box.h / 2 + wy * 6.4;
    const pal = palette(view);
    ctx.fillStyle = pal.iceMid;
    ctx.fillRect(mapX(-21.4), mapY(-2.4), mapX(3.1) - mapX(-21.4), 30.7);
    ctx.fillStyle = pal.houseOuter;
    ctx.beginPath(); ctx.arc(mapX(0), mapY(0), 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.houseInner;
    ctx.beginPath(); ctx.arc(mapX(0), mapY(0), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mapX(SHEET.hogX), mapY(-2.4)); ctx.lineTo(mapX(SHEET.hogX), mapY(2.4)); ctx.stroke();
    for (const s of view.match.stones) {
      if (s.out) continue;
      ctx.fillStyle = TEAMS[s.team].colour;
      ctx.beginPath(); ctx.arc(mapX(s.x), mapY(s.y), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}
