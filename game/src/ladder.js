// ladder.js — RIVAL SKIP LADDER: six named AI skips to climb, each with a
// genuinely different calling style. A style is not a label: its biases
// feed straight into ai.js chooseShot (guard/draw/freeze/takeout/peel
// appetite, opening-book weight, execution noise and call randomness), so
// the Gardener really does bury you behind guards while the Hammer really
// does come at your shot stone. Beat a rival to unlock the next; wins and
// losses per rival persist in localStorage. Pure logic, no DOM, so
// tools/qa-ladder.mjs can verify progression and style headlessly.

/**
 * The six rival skips, easiest first. `difficulty` is the ai.js tier
 * (0 rookie, 1 club, 2 champion); `bias` is added to the evaluated value
 * of each candidate kind in chooseShot; `openingGuard` scales the
 * opening guard book; `noiseScale` scales execution error; `chaos`
 * scales how randomly the skip picks between close calls.
 */
export const RIVAL_SKIPS = [
  {
    id: 'pippa-vale', name: 'PIPPA VALE', style: 'THE GARDENER',
    blurb: 'Plants guards early and hides behind them.',
    difficulty: 0, openingGuard: 1.35, noiseScale: 1.0, chaos: 1.0,
    bias: { guard: 1.5, draw: 0.5, freeze: 0.2, 'hit-and-roll': -0.7, takeout: -1.1, peel: -0.9 },
  },
  {
    id: 'dex-morrow', name: 'DEX MORROW', style: 'THE BLANKER',
    blurb: 'Peels everything and blanks ends to keep hammer.',
    difficulty: 1, openingGuard: 0.55, noiseScale: 1.15, chaos: 1.25,
    bias: { guard: -0.5, draw: -0.4, freeze: -0.6, 'hit-and-roll': 0.5, takeout: 0.9, peel: 1.7 },
  },
  {
    id: 'ingrid-sol', name: 'INGRID SOL', style: 'DRAW ARTIST',
    blurb: 'Featherweight draws that bend onto the button.',
    difficulty: 1, openingGuard: 0.9, noiseScale: 0.75, chaos: 0.7,
    bias: { guard: 0.4, draw: 1.5, freeze: 0.9, 'hit-and-roll': -0.4, takeout: -0.9, peel: -1.2 },
  },
  {
    id: 'rafael-ortiz', name: 'RAFAEL ORTIZ', style: 'THE HAMMER',
    blurb: 'Takeout weight at anything that dares to count.',
    difficulty: 1, openingGuard: 0.3, noiseScale: 0.9, chaos: 0.9,
    bias: { guard: -1.0, draw: -0.7, freeze: -0.8, 'hit-and-roll': 1.1, takeout: 1.8, peel: 1.2 },
  },
  {
    id: 'yuki-tanaka', name: 'YUKI TANAKA', style: 'FREEZE SURGEON',
    blurb: 'Freezes onto your counter and rolls behind cover.',
    difficulty: 2, openingGuard: 0.85, noiseScale: 0.65, chaos: 0.55,
    bias: { guard: 0.6, draw: 0.7, freeze: 1.9, 'hit-and-roll': 1.2, takeout: -0.3, peel: -0.5 },
  },
  {
    id: 'astrid-lund', name: 'ASTRID LUND', style: 'THE WALL',
    blurb: 'Champion skip. No weakness: guards, draws, hits.',
    difficulty: 2, openingGuard: 1.0, noiseScale: 0.5, chaos: 0.35,
    bias: { guard: 0.7, draw: 0.7, freeze: 0.7, 'hit-and-roll': 0.7, takeout: 0.7, peel: 0.4 },
  },
];

export const LADDER_TIERS = ['ROOKIE', 'CLUB', 'CHAMPION'];
const STORAGE_KEY = 'hurry-hard-rival-ladder-v1';

export function rivalById(id) {
  return RIVAL_SKIPS.find((r) => r.id === id) ?? RIVAL_SKIPS[0];
}
export function rivalIndex(id) {
  const i = RIVAL_SKIPS.findIndex((r) => r.id === id);
  return i === -1 ? 0 : i;
}

/** Fresh ladder: no wins, no losses, nobody beaten yet. */
export function newLadderProgress() {
  const record = {};
  for (const r of RIVAL_SKIPS) record[r.id] = { w: 0, l: 0 };
  return { record, beaten: [] };
}

/** Total ladder wins and losses across all six rivals. */
export function ladderRecord(progress) {
  let w = 0, l = 0;
  for (const r of RIVAL_SKIPS) {
    w += progress?.record?.[r.id]?.w ?? 0;
    l += progress?.record?.[r.id]?.l ?? 0;
  }
  return { w, l };
}

export function isBeaten(progress, rivalId) {
  return !!progress?.beaten?.includes(rivalId);
}

/**
 * The next rival to beat: the first unbeaten skip on the ladder. When
 * the whole ladder is cleared this is the champion again — a rematch
 * against THE WALL, flagged with `cleared` so the UI can say so.
 */
export function nextRival(progress) {
  const rival = RIVAL_SKIPS.find((r) => !isBeaten(progress, r.id));
  if (rival) return { rival, index: rivalIndex(rival.id), cleared: false };
  const champion = RIVAL_SKIPS[RIVAL_SKIPS.length - 1];
  return { rival: champion, index: RIVAL_SKIPS.length - 1, cleared: true };
}

/** A rival can be challenged once beaten (rematch) or when they are next. */
export function isUnlocked(progress, rivalId) {
  return isBeaten(progress, rivalId) || nextRival(progress).rival.id === rivalId;
}

/**
 * Record a finished ladder match. A win marks the rival beaten (the next
 * rival advances past them); a loss only dents the record — the same
 * rival stays next up. Rematch wins over beaten rivals never skip the
 * queue. Returns { progress, advanced, next } for the banner.
 */
export function recordLadderResult(progress, rivalId, won) {
  const rec = progress.record[rivalId] ?? (progress.record[rivalId] = { w: 0, l: 0 });
  const wasNext = nextRival(progress).rival.id === rivalId && !isBeaten(progress, rivalId);
  if (won) {
    rec.w++;
    if (!isBeaten(progress, rivalId)) progress.beaten.push(rivalId);
  } else {
    rec.l++;
  }
  return { progress, advanced: won && wasNext, next: nextRival(progress) };
}

/** Load the saved ladder; any storage failure falls back to a fresh one. */
export function loadLadderProgress(storage) {
  const progress = newLadderProgress();
  try {
    const store = storage ?? globalThis.localStorage;
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return progress;
    const saved = JSON.parse(raw);
    for (const r of RIVAL_SKIPS) {
      const rec = saved?.record?.[r.id];
      if (Number.isFinite(rec?.w)) progress.record[r.id].w = Math.max(0, Math.round(rec.w));
      if (Number.isFinite(rec?.l)) progress.record[r.id].l = Math.max(0, Math.round(rec.l));
    }
    if (Array.isArray(saved?.beaten)) {
      progress.beaten = RIVAL_SKIPS
        .filter((r) => saved.beaten.includes(r.id))
        .map((r) => r.id);
    }
  } catch { /* private mode / no storage: in-memory ladder still works */ }
  return progress;
}

/** Persist the ladder; silently no-ops when storage is unavailable. */
export function saveLadderProgress(progress, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(STORAGE_KEY, JSON.stringify({
      record: progress.record, beaten: progress.beaten,
    }));
  } catch { /* in-memory only */ }
}
