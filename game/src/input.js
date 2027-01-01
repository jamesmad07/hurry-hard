// input.js — mouse and keyboard. Aim with the mouse over the sheet (the
// skip's broom follows you), drag the weight meter, click RELEASE, then
// hold SPACE or the mouse to sweep. The panel also opens the season
// tour map, the rival skip ladder, the called-shot drill board and
// ghost replay. Keys mirror everything.
import { uiRects, VIEW, W, H } from './render.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/**
 * Wire input to the game. `handlers` supplies: onAim(x,y), onWeight(w),
 * onShotType(type), onTurn(), onRelease(), onSweep(on), onMode(mode),
 * onLadder(), onNewMatch(), onKey(key), onFirstGesture(), plus the
 * drill-board handlers isDrill(), onDrills(), onReplay(),
 * onDrillSelect(i), onDrillRetry(), onDrillNext(), onDrillExit(), plus
 * the ladder-board handlers isLadder(), onLadder(), onLadderSelect(i),
 * onLadderBack().
 */
export function attachInput(canvas, handlers) {
  const rects = uiRects();
  let weightDragging = false;
  let mouseSweeping = false;

  function toStage(event) {
    const box = canvas.getBoundingClientRect();
    return [
      (event.clientX - box.left) / box.width * W,
      (event.clientY - box.top) / box.height * H,
    ];
  }
  function weightFromX(x) {
    const r = rects.weight;
    return Math.min(1, Math.max(0, (x - r.x - 6) / (r.w - 12)));
  }

  canvas.addEventListener('pointermove', (event) => {
    const [x, y] = toStage(event);
    if (weightDragging) { handlers.onWeight(weightFromX(x)); return; }
    if (x >= VIEW.x && x <= VIEW.x + VIEW.w && y >= VIEW.y && y <= VIEW.y + VIEW.h) {
      handlers.onAim(x, y);
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    handlers.onFirstGesture();
    const [x, y] = toStage(event);
    for (const type of ['draw', 'guard', 'takeout', 'peel']) {
      if (inside(rects['shot_' + type], x, y)) { handlers.onShotType(type); return; }
    }
    if (inside(rects.turn, x, y)) { handlers.onTurn(); return; }
    if (inside(rects.weight, x, y)) {
      weightDragging = true;
      handlers.onWeight(weightFromX(x));
      return;
    }
    if (handlers.isSeason?.()) {
      for (let i = 0; i < 6; i++) {
        if (inside(rects['season_' + i], x, y)) { handlers.onSeasonSelect(i); return; }
      }
      if (inside(rects.season_back, x, y)) { handlers.onSeasonBack(); return; }
      if (inside(rects.season_drills, x, y)) { handlers.onDrills(); return; }
      if (inside(rects.season_replay, x, y)) { handlers.onReplay(); return; }
    } else if (handlers.isLadder?.()) {
      for (let i = 0; i < 6; i++) {
        if (inside(rects['ladder_' + i], x, y)) { handlers.onLadderSelect(i); return; }
      }
      if (inside(rects.ladder_back, x, y)) { handlers.onLadderBack(); return; }
      if (inside(rects.ladder_replay, x, y)) { handlers.onReplay(); return; }
      if (inside(rects.ladder_drills, x, y)) { handlers.onDrills(); return; }
    } else if (handlers.isDrill?.()) {
      for (let i = 0; i < 6; i++) {
        if (inside(rects['drill_' + i], x, y)) { handlers.onDrillSelect(i); return; }
      }
      if (inside(rects.drill_retry, x, y)) { handlers.onDrillRetry(); return; }
      if (inside(rects.drill_next, x, y)) { handlers.onDrillNext(); return; }
      if (inside(rects.drill_replay, x, y)) { handlers.onReplay(); return; }
      if (inside(rects.drill_exit, x, y)) { handlers.onDrillExit(); return; }
    } else {
      if (inside(rects.drills, x, y)) { handlers.onDrills(); return; }
      if (inside(rects.replay, x, y)) { handlers.onReplay(); return; }
      if (inside(rects.season, x, y)) { handlers.onSeason(); return; }
      if (inside(rects.mode_ai, x, y)) { handlers.onMode('ai'); return; }
      if (inside(rects.mode_2p, x, y)) { handlers.onMode('2p'); return; }
      if (inside(rects.ladder, x, y)) { handlers.onLadder(); return; }
      if (inside(rects.new_match, x, y)) { handlers.onNewMatch(); return; }
    }
    if (inside(rects.release, x, y)) {
      if (handlers.isSliding()) { mouseSweeping = true; handlers.onSweep(true); }
      else handlers.onRelease();
      return;
    }
    // Pressing on the sheet while the stone slides also sweeps.
    if (handlers.isSliding() && x >= VIEW.x && x <= VIEW.x + VIEW.w
      && y >= VIEW.y && y <= VIEW.y + VIEW.h) {
      mouseSweeping = true;
      handlers.onSweep(true);
    }
  });
  window.addEventListener('pointerup', () => {
    weightDragging = false;
    if (mouseSweeping) { mouseSweeping = false; handlers.onSweep(false); }
  });

  const held = new Set();
  window.addEventListener('keydown', (event) => {
    handlers.onFirstGesture();
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      event.preventDefault();
      if (!held.has(' ')) { held.add(' '); handlers.onSweep(true); }
      return;
    }
    if (key === 'enter') { handlers.onRelease(); return; }
    handlers.onKey(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      held.delete(' ');
      if (!mouseSweeping) handlers.onSweep(false);
    }
  });
}
