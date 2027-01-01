// render-figures.js — PLAYERS ON THE ICE: full-figure sweepers and the
// thrower at the hack. Figures are drawn large and clear of the granite
// (jacket with zipper and team stripe, trousers in a sliding stride,
// shoes, head with cap and hair, both arms reaching to a broom whose
// pad scrubs the ice just in front of the stone) so a contact-sheet
// thumbnail reads "two sweepers working a stone", not a coloured blob
// on top of it. Only the broom pad reaches into the lane.
import { TEAMS } from './state.js';
import { worldToScreen } from './render-stage.js';

/**
 * One player figure centred at screen (x, y). `scale` is the figure's
 * half-height in px; `lean` -1..1 tips the torso toward travel;
 * `broom` is the screen point where the pad scrubs (null = resting
 * broom beside the figure); `padAngle` orients the pad across travel.
 */
export function drawFigure(ctx, x, y, scale, colour, dark, lean, broom, padAngle, sweeping, time) {
  const s = scale;
  // Soft contact shadow, offset like the arena lights.
  ctx.fillStyle = 'rgba(12,28,52,0.28)';
  ctx.beginPath(); ctx.ellipse(x + s * 0.14, y + s * 0.52, s * 0.52, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(12,28,52,0.18)';
  ctx.beginPath(); ctx.ellipse(x + s * 0.2, y + s * 0.56, s * 0.68, s * 0.26, 0, 0, Math.PI * 2); ctx.fill();

  const hipX = x, hipY = y + s * 0.14;
  const shoX = x + lean * s * 0.34, shoY = y - s * 0.38;
  // Legs: dark trousers in a wide sliding stride, team stripe, shoes.
  ctx.lineCap = 'round';
  for (const [fx, fy] of [[-0.44, 0.5], [0.4, 0.48]]) {
    ctx.strokeStyle = '#1a2434'; ctx.lineWidth = Math.max(4, s * 0.21);
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(x + fx * s, y + fy * s); ctx.stroke();
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1.6, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(hipX + fx * s * 0.35, hipY + (fy * s - s * 0.14) * 0.35);
    ctx.lineTo(x + fx * s * 0.92, y + fy * s * 0.94);
    ctx.stroke();
    // Shoe with a light sole so feet read on white ice.
    ctx.fillStyle = '#0c121e';
    ctx.beginPath(); ctx.ellipse(x + fx * s, y + fy * s + s * 0.04, s * 0.17, s * 0.085, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(x + fx * s, y + fy * s + s * 0.1, s * 0.16, s * 0.04, 0, 0, Math.PI); ctx.fill();
  }
  // Jacket: filled torso leaning into the work, darker side shade,
  // centre zipper and a chest stripe in the team light colour.
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(7, s * 0.44);
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(shoX, shoY); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(3, s * 0.16);
  ctx.beginPath();
  ctx.moveTo(hipX - s * 0.13, hipY + s * 0.02);
  ctx.lineTo(shoX - s * 0.13, shoY + s * 0.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.8, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(hipX + lean * s * 0.05, hipY - s * 0.02);
  ctx.lineTo(shoX, shoY + s * 0.02);
  ctx.stroke();
  // Head: skin, hair under a team cap with a brim toward travel.
  const hx = x + lean * s * 0.42, hy = y - s * 0.6;
  ctx.fillStyle = '#eec39b';
  ctx.beginPath(); ctx.arc(hx, hy, s * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(hx - lean * s * 0.06, hy + s * 0.05, s * 0.2, Math.PI * 0.55, Math.PI * 1.5); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(hx, hy - s * 0.05, s * 0.23, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx + lean * s * 0.24, hy - s * 0.1, s * 0.17, s * 0.06, lean * 0.25, 0, Math.PI * 2);
  ctx.fill();
  // Broom first (behind arms at the grips): pad flat on the ice ahead
  // of the stone, long handle up to both hands.
  const bx = broom ? broom[0] : x + s * 0.62;
  const by = broom ? broom[1] : y + s * 0.5;
  const gripX = bx + (shoX - bx) * 0.44, gripY = by + (shoY - by) * 0.44 - s * 0.1;
  const grip2X = bx + (gripX - bx) * 0.42, grip2Y = by + (gripY - by) * 0.42;
  ctx.strokeStyle = '#7c5a2e'; ctx.lineWidth = Math.max(2.6, s * 0.085);
  ctx.beginPath(); ctx.moveTo(gripX, gripY); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,200,0.5)'; ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath(); ctx.moveTo(gripX, gripY - 1); ctx.lineTo(bx, by - 1); ctx.stroke();
  // Arms in jacket colour with skin hands on the handle.
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(3.4, s * 0.16);
  ctx.beginPath();
  ctx.moveTo(shoX, shoY + s * 0.08); ctx.lineTo(gripX, gripY);
  ctx.moveTo(shoX - s * 0.06, shoY + s * 0.18); ctx.lineTo(grip2X, grip2Y);
  ctx.stroke();
  ctx.fillStyle = '#eec39b';
  for (const [gx, gy] of [[gripX, gripY], [grip2X, grip2Y]]) {
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(2.4, s * 0.085), 0, Math.PI * 2); ctx.fill();
  }
  // Pad: shadow, dark head, bright edge while sweeping, bristle lines.
  ctx.fillStyle = 'rgba(12,28,52,0.3)';
  ctx.beginPath(); ctx.ellipse(bx + 3, by + 4, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sweeping ? '#1f2a3a' : '#46536a';
  ctx.beginPath(); ctx.ellipse(bx, by, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = sweeping ? '#ffd166' : 'rgba(20,30,48,0.8)';
  ctx.lineWidth = sweeping ? 2.8 : 1.6;
  ctx.beginPath(); ctx.ellipse(bx, by, s * 0.34, s * 0.12, padAngle, 0, Math.PI * 2); ctx.stroke();
  if (sweeping) {
    // Ice spray kicked up by the scrubbing pad.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 7; i++) {
      const a = time * 13 + i * 2.4;
      const px = bx + Math.cos(a) * s * (0.3 + (i % 3) * 0.14);
      const py = by + Math.sin(a) * s * 0.16 - s * 0.05;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, s * 0.035), 0, Math.PI * 2); ctx.fill();
    }
  }
}

/**
 * Both sweepers riding the delivered stone: bodies ahead of and beside
 * it with clear air between jacket and granite, pads scrubbing the ice
 * just in front. Figure size grows with the camera, capped so a
 * takeout close-up keeps the house in frame.
 */
export function drawSweepers(ctx, cam, stone, sweeping, time) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const dirx = speed > 0.05 ? stone.vx / speed : 1;
  const diry = speed > 0.05 ? stone.vy / speed : 0;
  const team = TEAMS[stone.team];
  const figScale = Math.min(56, Math.max(26, cam.scale * 0.58));
  const padAngle = Math.atan2(dirx, -diry); // pad across the travel line
  for (const side of [-1, 1]) {
    const wx = stone.x + dirx * 0.92 - diry * side * 0.92;
    const wy = stone.y + diry * 0.92 + dirx * side * 0.92;
    const [sx, sy] = worldToScreen(cam, wx, wy);
    const scrub = sweeping ? Math.sin(time * 17 + side * 2.1) * 0.09 : 0;
    const broomWx = stone.x + dirx * 0.56 - diry * (side * 0.34 + scrub);
    const broomWy = stone.y + diry * 0.56 + dirx * (side * 0.34 + scrub);
    const broom = worldToScreen(cam, broomWx, broomWy);
    drawFigure(ctx, sx, sy, figScale, team.colour, team.dark, dirx * 0.9,
      broom, padAngle, sweeping, time + side);
  }
}
