// achievements.js — ACHIEVEMENTS: twelve medals earned by real play,
// never by opening a menu. Every unlock is evaluated from settled stone
// positions, end scores, drill grades and ladder results in main.js
// (button kiss, guard wall, takeout artist, steal, sweep hero, ...),
// persisted in localStorage, toasted on the banner chip when earned,
// and shown as a medal row on the season map and match panel. Pure
// logic, no DOM, so tools/qa-season.mjs can verify every trigger.

/** The twelve medals, in display order. `icon` is the medal glyph. */
export const ACHIEVEMENTS = [
  { id: 'first-counter', icon: '◎', name: 'FIRST COUNTER', how: 'Sit shot stone after your delivery' },
  { id: 'button-kiss', icon: '⌖', name: 'BUTTON KISS', how: 'Stop within 0.25 m of the button' },
  { id: 'guard-wall', icon: '▦', name: 'GUARD WALL', how: 'Two of your guards up at once' },
  { id: 'takeout-artist', icon: '✦', name: 'TAKEOUT ARTIST', how: 'Remove their shot stone' },
  { id: 'sweep-hero', icon: '≋', name: 'SWEEP HERO', how: 'Sweep a stone into counting position' },
  { id: 'double', icon: '2', name: 'DOUBLE', how: 'Score 2 or more in one end' },
  { id: 'steal', icon: '♞', name: 'THE STEAL', how: 'Score without the hammer' },
  { id: 'blank-keeper', icon: '∅', name: 'BLANK KEEPER', how: 'Blank an end to keep hammer' },
  { id: 'extra-end', icon: '＋', name: 'EXTRA END', how: 'Force a tied match past end 8' },
  { id: 'match-winner', icon: '♛', name: 'MATCH WINNER', how: 'Win a full 8-end match' },
  { id: 'ladder-climber', icon: '▲', name: 'LADDER CLIMBER', how: 'Beat a rival skip' },
  { id: 'drill-master', icon: '★', name: 'DRILL MASTER', how: 'Earn 12 drill stars in total' },
];
export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
const STORAGE_KEY = 'hurry-hard-achievements-v1';

export function achievementById(id) {
  return ACHIEVEMENTS.find((a) => a.id === id) ?? null;
}
export function newAchievementProgress() {
  return { unlocked: [] };
}
export function hasAchievement(progress, id) {
  return !!progress?.unlocked?.includes(id);
}
/** Unlock one medal; returns the achievement only when newly earned. */
export function unlockAchievement(progress, id) {
  const def = achievementById(id);
  if (!def || hasAchievement(progress, id)) return null;
  progress.unlocked.push(id);
  return def;
}

/**
 * Medals a single settled delivery can earn. `ctx` is assembled by
 * main.js from the real settled position:
 * { team, deliveredInHouse, deliveredDist, countingTeam, guardCount,
 *   removedShotStone, swept, countingIds, deliveredId }
 * Only the human's AMBER deliveries count (team 0) — medals are yours.
 */
export function shotAchievements(ctx) {
  const earned = [];
  if (ctx.team !== 0) return earned;
  if (ctx.countingTeam === 0) earned.push('first-counter');
  if (ctx.deliveredInHouse && ctx.deliveredDist <= 0.25) earned.push('button-kiss');
  if (ctx.guardCount >= 2) earned.push('guard-wall');
  if (ctx.removedShotStone) earned.push('takeout-artist');
  if (ctx.swept && ctx.countingIds?.includes(ctx.deliveredId)) earned.push('sweep-hero');
  return earned;
}

/**
 * Medals a finished end can earn: { scoringTeam, points, hammerTeam }.
 * A steal is scoring without hammer; a blank keeper blanks with hammer.
 */
export function endAchievements(ctx) {
  const earned = [];
  if (ctx.scoringTeam === 0 && ctx.points >= 2) earned.push('double');
  if (ctx.scoringTeam === 0 && ctx.hammerTeam !== 0) earned.push('steal');
  if (ctx.scoringTeam === null && ctx.hammerTeam === 0) earned.push('blank-keeper');
  return earned;
}

/** Load saved medals; any storage failure falls back to none earned. */
export function loadAchievementProgress(storage) {
  const progress = newAchievementProgress();
  try {
    const store = storage ?? globalThis.localStorage;
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return progress;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved?.unlocked)) {
      progress.unlocked = ACHIEVEMENTS
        .filter((a) => saved.unlocked.includes(a.id))
        .map((a) => a.id);
    }
  } catch { /* private mode / no storage: in-memory medals still work */ }
  return progress;
}

/** Persist medals; silently no-ops when storage is unavailable. */
export function saveAchievementProgress(progress, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(STORAGE_KEY, JSON.stringify({ unlocked: progress.unlocked }));
  } catch { /* in-memory only */ }
}
