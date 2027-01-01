// render.js — FRAME COMPOSER: draws one full broadcast frame from the
// three renderers — render-sheet.js (arena, ice, house, granite, brush
// lane, ghost stones), render-figures.js (sweepers and thrower, large
// and clear of the stone) and render-hud.js (score bug, scoreboard,
// season card, drill/ladder/season boards, controls) — on the stage
// geometry from render-stage.js. Logical stage is 1280x720; main.js
// scales it to the window.
import { SHEET, scoreEnd } from './physics.js';
import { TEAMS, currentTeam } from './state.js';
import { W, H, VIEW, LINE, rr } from './render-stage.js';
import {
  drawArena, drawBoards, drawSheet, drawStone, drawTrail, drawDrillTarget,
  drawGhostReplay, drawPrediction, drawParticles, drawImpact, drawPiP,
} from './render-sheet.js';
import { drawFigure, drawSweepers } from './render-figures.js';
import { drawTopBar, drawPanel, drawControls, drawBanner } from './render-hud.js';

export { W, H, VIEW, uiRects, screenToWorld, worldToScreen } from './render-stage.js';

/** Draw one full frame. `view` is assembled by main.js each tick. */
export function drawFrame(ctx, view) {
  const cam = view.camera;
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14); ctx.clip();
  drawArena(ctx, cam, view);
  drawBoards(ctx, cam, view);
  drawSheet(ctx, cam, view);
  drawTrail(ctx, cam, view.trail);
  drawDrillTarget(ctx, cam, view);
  // Prediction hides while the ghost plays, so the replay lane reads clean.
  if (view.match.phase === 'aim' && view.humanTurn && !view.ghost) drawPrediction(ctx, cam, view);
  if (view.replayTrail && view.replayTrail.length > 1 && view.match.phase === 'aim') {
    drawTrail(ctx, cam, view.replayTrail, true);
  }
  if (view.ghostPath && view.ghostPath.length > 1) drawTrail(ctx, cam, view.ghostPath, true);
  const counting = new Set(view.countingIds ?? scoreEnd(view.match.stones).counting);
  const sorted = [...view.match.stones].filter((s) => !s.out)
    .sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, cam, s, view.time, counting.has(s.id));
  // Thrower at the hack while aiming; sweepers ride the delivered stone.
  if (view.match.phase === 'aim' && !view.season?.open && !view.ladder?.open) {
    const team = TEAMS[currentTeam(view.match) ?? 0];
    const [tx, ty] = [
      VIEW.x + VIEW.w / 2 + (SHEET.hackX - 0.62 - cam.cx) * cam.scale,
      VIEW.y + VIEW.h / 2 + ((view.aim.aimY ?? 0) * 0.12 - cam.cy) * cam.scale,
    ];
    if (tx > VIEW.x - 30) {
      drawFigure(ctx, tx, ty, Math.min(58, Math.max(26, cam.scale * 0.58)),
        team.colour, team.dark, 1, null, 0.4, false, view.time);
      const preview = {
        id: 9999, team: currentTeam(view.match) ?? 0,
        x: SHEET.hackX, y: (view.aim.aimY ?? 0) * 0.12, angle: view.aim.spin * 0.6,
      };
      drawStone(ctx, cam, preview, view.time);
    }
  }
  if (view.delivered && view.match.phase === 'sliding') {
    drawSweepers(ctx, cam, view.delivered, view.sweeping, view.time);
  }
  drawGhostReplay(ctx, cam, view);
  drawImpact(ctx, cam, view.impact);
  drawParticles(ctx, cam, view.particles);
  // Vignette: arena darkness closing in at the viewport corners.
  const vig = ctx.createRadialGradient(
    VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2, VIEW.h * 0.42,
    VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2, VIEW.w * 0.72);
  vig.addColorStop(0, 'rgba(4,8,16,0)');
  vig.addColorStop(1, 'rgba(4,8,16,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.restore();
  rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
  drawPiP(ctx, view);
  drawBanner(ctx, view);
  drawTopBar(ctx, view);
  drawPanel(ctx, view);
  drawControls(ctx, view);
}
