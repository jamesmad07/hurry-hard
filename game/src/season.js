// season.js — SEASON TOUR: six venues on the road up the rival ladder.
// Every rival defends a home rink, and the ice is genuinely different at
// each stop: `ice.friction` / `ice.curl` feed physics.setIceProfile, so
// a draw that sits on the button at heavy Foundry Hall sails through the
// house on slick Glacier Point, and the big-curl Summit sheet bends a
// stone metres further than Willow Creek. The AI reads the same ice
// (ai.js draw weight follows friction), the aim prediction simulates it,
// and the season map shows each stop's speed/curl bars, home skip and
// lock state. Palette per venue re-skins the arena, boards and house so
// every stop looks like its own rink. Pure data + helpers, no DOM, so
// tools/qa-season.mjs can prove the ice really changes the physics.

/**
 * The six season venues, in tour order (index = rival ladder index).
 * ice: friction (lower = faster ice), curl (higher = more bend),
 * sweepFriction/sweepCurl (how much sweeping carries / straightens).
 * speedBar/curlBar are the 0..1 broadcast bars shown on the map; they
 * are derived from the physics numbers, not invented separately.
 */
export const SEASON_VENUES = [
  {
    id: 'willow-creek', name: 'WILLOW CREEK CLUB', short: 'WILLOW CREEK', city: 'Home sheet',
    tagline: 'Grippy club ice — honest weight, gentle bend.',
    ice: { friction: 1.05, curl: 0.145, sweepFriction: 0.72, sweepCurl: 0.28 },
    palette: {
      iceTop: '#e6eef2', iceMid: '#f7faf7', iceBot: '#dce8e2',
      houseOuter: '#2e7d5b', houseInner: '#c0392b', boards: '#17352a',
      boardAccent: '#e8b64c', glow: 'rgba(150,220,180,0.16)', sign: '#8fd6ae',
    },
  },
  {
    id: 'harborview', name: 'HARBORVIEW ARENA', short: 'HARBORVIEW', city: 'Portside',
    tagline: 'Fast harbour ice — draws run, takeouts fly.',
    ice: { friction: 0.93, curl: 0.155, sweepFriction: 0.76, sweepCurl: 0.24 },
    palette: {
      iceTop: '#ddeaf4', iceMid: '#f2f8fc', iceBot: '#d2e2f0',
      houseOuter: '#155e8a', houseInner: '#d63a2f', boards: '#12283e',
      boardAccent: '#38b6d3', glow: 'rgba(120,200,255,0.17)', sign: '#7fd4f2',
    },
  },
  {
    id: 'aurora-dome', name: 'AURORA DOME', short: 'AURORA DOME', city: 'North lights',
    tagline: 'Curling ice under the lights — big late bend.',
    ice: { friction: 0.98, curl: 0.215, sweepFriction: 0.74, sweepCurl: 0.22 },
    palette: {
      iceTop: '#e2e6f6', iceMid: '#f6f8fd', iceBot: '#d8def2',
      houseOuter: '#4b3f9e', houseInner: '#d63a2f', boards: '#1d1a3e',
      boardAccent: '#3fe0c5', glow: 'rgba(110,255,210,0.18)', sign: '#7df0d4',
    },
  },
  {
    id: 'foundry-hall', name: 'FOUNDRY HALL', short: 'FOUNDRY HALL', city: 'Ironworks',
    tagline: 'Heavy hall ice — bring extra weight or die short.',
    ice: { friction: 1.1, curl: 0.135, sweepFriction: 0.7, sweepCurl: 0.3 },
    palette: {
      iceTop: '#ece7dd', iceMid: '#faf7ef', iceBot: '#e2dacb',
      houseOuter: '#8a4b16', houseInner: '#b02a20', boards: '#33200f',
      boardAccent: '#f59e0b', glow: 'rgba(255,190,110,0.16)', sign: '#ffc46b',
    },
  },
  {
    id: 'glacier-point', name: 'GLACIER POINT', short: 'GLACIER POINT', city: 'High ice',
    tagline: 'Slick glacier sheet — feather weight, long carry.',
    ice: { friction: 0.89, curl: 0.19, sweepFriction: 0.78, sweepCurl: 0.2 },
    palette: {
      iceTop: '#d9f0f4', iceMid: '#f0fbfc', iceBot: '#cde8ee',
      houseOuter: '#0e7c86', houseInner: '#d63a2f', boards: '#0d2f38',
      boardAccent: '#67e8f9', glow: 'rgba(140,240,255,0.2)', sign: '#a5f3fc',
    },
  },
  {
    id: 'summit-rink', name: 'SUMMIT CHAMPIONSHIP RINK', short: 'SUMMIT RINK', city: 'The final',
    tagline: 'Championship ice — fast, and it bends like a banana.',
    ice: { friction: 0.95, curl: 0.235, sweepFriction: 0.75, sweepCurl: 0.18 },
    palette: {
      iceTop: '#e8e2f2', iceMid: '#f9f7fd', iceBot: '#ddd2ec',
      houseOuter: '#6d28a8', houseInner: '#c81e3a', boards: '#271243',
      boardAccent: '#fbbf24', glow: 'rgba(220,180,255,0.2)', sign: '#e9c46a',
    },
  },
];

export function venueById(id) {
  return SEASON_VENUES.find((v) => v.id === id) ?? SEASON_VENUES[0];
}
export function venueIndex(id) {
  const i = SEASON_VENUES.findIndex((v) => v.id === id);
  return i === -1 ? 0 : i;
}
/** Rival i defends venue i — the tour and the ladder are one road. */
export function venueForRivalIndex(index) {
  return SEASON_VENUES[Math.max(0, Math.min(SEASON_VENUES.length - 1, index))];
}

/** Broadcast 0..1 bars derived from the real physics numbers. */
export function iceBars(venue) {
  const speed = (1.14 - venue.ice.friction) / (1.14 - 0.85); // fast ice -> 1
  const curl = (venue.ice.curl - 0.12) / (0.25 - 0.12);      // big bend -> 1
  const clamp = (v) => Math.max(0.04, Math.min(1, v));
  return { speed: clamp(speed), curl: clamp(curl) };
}

/** One-line ice report for the panel, e.g. "FAST ICE · BIG CURL". */
export function iceReport(venue) {
  const { speed, curl } = iceBars(venue);
  const speedWord = speed > 0.72 ? 'FAST ICE' : speed > 0.42 ? 'TRUE ICE' : 'HEAVY ICE';
  const curlWord = curl > 0.72 ? 'BIG CURL' : curl > 0.42 ? 'HONEST CURL' : 'STRAIGHT ICE';
  return `${speedWord} · ${curlWord}`;
}

/**
 * Shot telemetry from a delivered stone's real trail: release speed,
 * how far the stone bent sideways from its release line (curl drift),
 * and how long the sweepers worked it. Shown on the panel after every
 * delivery so weight calls get feedback, not vibes.
 */
export function shotTelemetry(trail, releaseSpeed, sweepSeconds) {
  if (!trail || trail.length < 2) return null;
  const a = trail[0], b = trail[trail.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let drift = 0;
  for (const p of trail) {
    // Perpendicular distance from the release-to-rest chord.
    const d = Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
    if (d > drift) drift = d;
  }
  return {
    releaseSpeed,
    curlDrift: drift,
    sweepSeconds,
    carry: len,
  };
}
