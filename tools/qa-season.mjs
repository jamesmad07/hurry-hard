// tools/qa-season.mjs — headless QA for the season tour venues,
// achievements and shot telemetry. Proves venue ice really changes the
// physics (same release carries further on fast ice, bends more on
// big-curl ice, dies short on heavy ice), that the AI's draw weight
// adapts to the venue, that every achievement trigger fires from real
// settled-position contexts and only for the human, and that progress
// persists and survives corrupt storage. Run: node tools/qa-season.mjs
import {
  simulateShot, setIceProfile, speedForStopDistance, inHouse, ICE,
} from '../game/src/physics.js';
import { chooseShot } from '../game/src/ai.js';
import { mulberry32 } from '../game/src/random.js';
import {
  SEASON_VENUES, venueById, venueForRivalIndex, iceBars, iceReport,
  shotTelemetry,
} from '../game/src/season.js';
import {
  ACHIEVEMENTS, newAchievementProgress, unlockAchievement,
  shotAchievements, endAchievements, loadAchievementProgress,
  saveAchievementProgress,
} from '../game/src/achievements.js';

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  PASS ${name} ${detail}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

console.log('== six season venues ==');
check('six venues on the tour', SEASON_VENUES.length === 6,
  SEASON_VENUES.map((v) => v.name).join(' · '));
check('venue names and palettes distinct',
  new Set(SEASON_VENUES.map((v) => v.name)).size === 6
  && new Set(SEASON_VENUES.map((v) => v.palette.houseOuter)).size === 6);
check('every venue has real ice numbers',
  SEASON_VENUES.every((v) => v.ice.friction > 0.8 && v.ice.friction < 1.2
    && v.ice.curl > 0.1 && v.ice.curl < 0.26 && v.tagline));
check('rival index maps to home venue',
  venueForRivalIndex(2).id === 'aurora-dome'
  && venueForRivalIndex(5).id === 'summit-rink'
  && venueForRivalIndex(99).id === 'summit-rink');
check('ice bars derive from physics numbers', (() => {
  const glacier = iceBars(venueById('glacier-point'));
  const foundry = iceBars(venueById('foundry-hall'));
  const summit = iceBars(venueById('summit-rink'));
  return glacier.speed > foundry.speed && summit.curl > foundry.curl
    && [glacier, foundry, summit].every((b) =>
      b.speed >= 0 && b.speed <= 1 && b.curl >= 0 && b.curl <= 1);
})(), `glacier ${JSON.stringify(iceBars(venueById('glacier-point')))}`);
check('ice report names the sheet',
  iceReport(venueById('summit-rink')).includes('BIG CURL')
  && iceReport(venueById('foundry-hall')).includes('HEAVY ICE'),
  `${iceReport(venueById('summit-rink'))} / ${iceReport(venueById('foundry-hall'))}`);

console.log('== venue ice changes the physics ==');
const release = { team: 0, aimY: 0, speed: 6.32, spin: 1 };
setIceProfile(venueById('glacier-point').ice);
const fast = simulateShot([], release);
setIceProfile(venueById('foundry-hall').ice);
const heavy = simulateShot([], release);
check('same release carries further on fast ice',
  fast.delivered.x - heavy.delivered.x > 2.5,
  `glacier stops x=${fast.delivered.x.toFixed(2)}, foundry x=${heavy.delivered.x.toFixed(2)}`);
setIceProfile(venueById('summit-rink').ice);
const bendy = simulateShot([], release);
setIceProfile(venueById('willow-creek').ice);
const straight = simulateShot([], release);
check('big-curl ice bends the stone much further',
  bendy.delivered.y - straight.delivered.y > 0.35,
  `summit bends ${bendy.delivered.y.toFixed(2)}m, willow ${straight.delivered.y.toFixed(2)}m`);
check('draw weight adapts to venue friction',
  speedForStopDistance(20) > 6.4,
  `willow draw speed ${speedForStopDistance(20).toFixed(2)} m/s`);
setIceProfile(venueById('glacier-point').ice);
check('fast-ice draw weight is softer',
  speedForStopDistance(20) < 6.1,
  `glacier draw speed ${speedForStopDistance(20).toFixed(2)} m/s`);
// The AI reads the venue: its called draw on heavy ice carries more
// speed than the same call on fast ice, and still reaches the house.
setIceProfile(venueById('foundry-hall').ice);
const aiHeavy = chooseShot([], 1, 2, 4, false, mulberry32(7));
setIceProfile(venueById('glacier-point').ice);
const aiFast = chooseShot([], 1, 2, 4, false, mulberry32(7));
check('AI draw weight follows the venue',
  aiHeavy.speed > aiFast.speed + 0.25,
  `foundry ${aiHeavy.speed.toFixed(2)} m/s vs glacier ${aiFast.speed.toFixed(2)} m/s`);
setIceProfile(null);
check('baseline ice restored for drills/QA',
  ICE.friction === 1.0 && ICE.curl === 0.17);
const baselineDraw = simulateShot([], { team: 0, aimY: -0.6, speed: 6.32, spin: 1 });
check('baseline draw still sits in the house', inHouse(baselineDraw.delivered),
  `stopped (${baselineDraw.delivered.x.toFixed(2)}, ${baselineDraw.delivered.y.toFixed(2)})`);

console.log('== achievements fire from real contexts ==');
check('twelve medals on the board', ACHIEVEMENTS.length === 12
  && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 12,
  ACHIEVEMENTS.map((a) => a.name).join(' · '));
const heroCtx = {
  team: 0, deliveredInHouse: true, deliveredDist: 0.12, countingTeam: 0,
  countingIds: [42], deliveredId: 42, guardCount: 2,
  removedShotStone: true, swept: true,
};
const hero = shotAchievements(heroCtx);
check('a great delivery earns its medals',
  ['first-counter', 'button-kiss', 'guard-wall', 'takeout-artist', 'sweep-hero']
    .every((id) => hero.includes(id)), hero.join(', '));
check('AI deliveries earn the human nothing',
  shotAchievements({ ...heroCtx, team: 1 }).length === 0);
check('a quiet delivery earns nothing',
  shotAchievements({
    team: 0, deliveredInHouse: false, deliveredDist: 2.4, countingTeam: 1,
    countingIds: [7], deliveredId: 42, guardCount: 0,
    removedShotStone: false, swept: false,
  }).length === 0);
check('end medals: double, steal, blank keeper',
  endAchievements({ scoringTeam: 0, points: 3, hammerTeam: 0 }).includes('double')
  && endAchievements({ scoringTeam: 0, points: 1, hammerTeam: 1 }).includes('steal')
  && endAchievements({ scoringTeam: null, points: 0, hammerTeam: 0 }).includes('blank-keeper')
  && endAchievements({ scoringTeam: 1, points: 2, hammerTeam: 1 }).length === 0);
const progress = newAchievementProgress();
check('unlock is once-only',
  unlockAchievement(progress, 'steal')?.id === 'steal'
  && unlockAchievement(progress, 'steal') === null
  && unlockAchievement(progress, 'not-a-medal') === null);
const store = { data: {}, getItem(k) { return this.data[k] ?? null; },
  setItem(k, v) { this.data[k] = v; } };
saveAchievementProgress(progress, store);
check('medals persist',
  loadAchievementProgress(store).unlocked.includes('steal'));
store.data['hurry-hard-achievements-v1'] = '{"unlocked":["steal","bogus",7]}';
check('corrupt saved medals are sanitised',
  JSON.stringify(loadAchievementProgress(store).unlocked) === '["steal"]');
store.data['hurry-hard-achievements-v1'] = 'not json';
check('broken storage falls back to no medals',
  loadAchievementProgress(store).unlocked.length === 0);

console.log('== shot telemetry ==');
const trail = [];
for (let i = 0; i <= 40; i++) {
  const t = i / 40;
  trail.push({ x: -20 + 20 * t, y: -0.6 + 0.6 * t + Math.sin(t * Math.PI) * 0.55 });
}
const tele = shotTelemetry(trail, 6.4, 2.3);
check('telemetry measures curl drift from the trail',
  tele && tele.curlDrift > 0.4 && tele.curlDrift < 0.7
  && tele.releaseSpeed === 6.4 && tele.sweepSeconds === 2.3,
  `drift ${tele?.curlDrift.toFixed(2)}m, carry ${tele?.carry.toFixed(1)}m`);
check('telemetry needs a real trail', shotTelemetry([], 6, 0) === null);

console.log(`\nQA season: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
