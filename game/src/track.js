// Track building: a closed coastal loop made of road segments.
// Each segment carries its curve, heights, roadside sprites, star pickups and boost pads.

import { SEG_LEN, RUMBLE } from './config.js';

// Small deterministic RNG so a seed always builds the same decorations.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LENGTH = { none: 0, short: 25, medium: 50, long: 80 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 18, medium: 36, high: 58 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    stars: [],
    boostPad: false,
    fog: 0,
    clip: 0,
    looped: false,
    color: Math.floor(n / RUMBLE) % 2,
  });
}

function easeInOut(a, b, t) { return a + (b - a) * ((-Math.cos(t * Math.PI) / 2) + 0.5); }

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(segments, num = LENGTH.medium) { addRoad(segments, num, num, num, 0, 0); }
function addHill(segments, num, height) { addRoad(segments, num, num, num, 0, height); }
function addCurve(segments, num, curve, height = 0) { addRoad(segments, num, num, num, curve, height); }
function addSCurves(segments) {
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, -HILL.medium);
}

function addSprite(segments, n, kind, offset, scale = 1) {
  const seg = segments[((n % segments.length) + segments.length) % segments.length];
  seg.sprites.push({ kind, offset, scale });
}

// Builds the whole circuit: start straight, beach curves, cliff climb, harbour esses,
// a fast descent and the run home. Decorations, stars and boost pads are placed after.
export function buildTrack(seed = 7) {
  const segments = [];
  const rng = makeRng(seed);

  addStraight(segments, LENGTH.short);                    // start / finish straight
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.low); // turn 1 along the beach
  addStraight(segments, LENGTH.short);
  addCurve(segments, LENGTH.long, CURVE.medium, HILL.medium); // climbing right-hander
  addSCurves(segments);                                    // harbour esses
  addHill(segments, LENGTH.medium, HILL.high);             // cliff crest
  addCurve(segments, LENGTH.medium, -CURVE.hard, -HILL.medium); // hairpin down
  addStraight(segments, LENGTH.long);                      // back straight by the sea
  addCurve(segments, LENGTH.medium, -CURVE.medium, HILL.low);
  addHill(segments, LENGTH.short, -HILL.low);
  addCurve(segments, LENGTH.long, CURVE.hard, 0);          // final sweeper
  addStraight(segments, LENGTH.short);

  // Close the loop vertically: ease the last stretch back to the start height.
  const total = segments.length;
  const drift = lastY(segments);
  for (let n = 0; n < total; n++) {
    const t = n / total;
    segments[n].p1.world.y -= drift * t;
    segments[n].p2.world.y -= drift * ((n + 1) / total);
  }
  segments[total - 1].p2.world.y = 0;

  decorate(segments, rng);
  placePickups(segments, rng);

  return { segments, length: total * SEG_LEN, count: total };
}

const BILLBOARDS = ['SUNSET GP', 'BOOST!', 'COAST KART', 'GO GO GO', 'STAR = SPEED', 'LAP IT UP'];

function decorate(segments, rng) {
  const n = segments.length;
  // Start gantry flags and chequered posts near the line.
  for (let i = -2; i <= 2; i++) {
    addSprite(segments, i, 'flag', -1.7, 1.15);
    addSprite(segments, i, 'flag', 1.7, 1.15);
  }
  for (let i = 6; i < n; i += 4) {
    const side = i % 8 === 6 ? -1 : 1;
    const roll = rng();
    if (roll < 0.42) addSprite(segments, i, 'palm', side * (2.1 + rng() * 1.6), 0.9 + rng() * 0.5);
    else if (roll < 0.62) addSprite(segments, i, 'lamp', side * 1.55, 1);
    else if (roll < 0.78) addSprite(segments, i, 'rock', side * (2.4 + rng() * 2), 0.7 + rng() * 0.8);
    else if (roll < 0.9) addSprite(segments, i, 'bush', side * (1.9 + rng()), 0.8 + rng() * 0.6);
    else addSprite(segments, i, 'sign', side * 2.2, 1);
  }
  for (let i = 30; i < n; i += 55) {
    const seg = segments[i];
    seg.sprites.push({ kind: 'billboard', offset: (i % 110 < 55 ? -2.9 : 2.9), scale: 1, text: BILLBOARDS[Math.floor(rng() * BILLBOARDS.length)] });
  }
  // Beach umbrellas and boats' masts on the seaward side for the coast feel.
  for (let i = 12; i < n; i += 17) addSprite(segments, i, 'umbrella', 3.4 + rng() * 1.5, 0.9);
  for (let i = 22; i < n; i += 41) addSprite(segments, i, 'mast', 5.2 + rng() * 2, 1.2);
}

function placePickups(segments, rng) {
  const n = segments.length;
  // Star pickups: singles and arcs of three, on varied racing lines.
  for (let i = 40; i < n - 10; i += 44) {
    const lane = [-0.62, -0.25, 0.1, 0.45, 0.7][Math.floor(rng() * 5)];
    const arc = rng() < 0.55;
    const count = arc ? 3 : 1;
    for (let k = 0; k < count; k++) {
      const seg = segments[i + k * 3];
      seg.stars.push({ offset: lane + (arc ? Math.sin(k * 1.2) * 0.22 : 0), taken: false, spin: rng() * Math.PI * 2 });
    }
  }
  // Boost pads on the exits of the big corners and the back straight.
  for (const at of [0.16, 0.34, 0.52, 0.68, 0.84]) {
    const base = Math.floor(n * at);
    for (let k = 0; k < 4; k++) segments[(base + k) % n].boostPad = true;
  }
}

export function findSegment(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEG_LEN) % track.count];
}

// A top-down outline of the circuit for the minimap, integrated from segment curves.
export function trackOutline(track) {
  const pts = [];
  let x = 0, y = 0, heading = -Math.PI / 2;
  for (const seg of track.segments) {
    heading += seg.curve * 0.0016;
    x += Math.cos(heading) * 1;
    y += Math.sin(heading) * 1;
    pts.push({ x, y });
  }
  // Normalise into a 0..1 box.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const sx = 1 / Math.max(1, maxX - minX), sy = 1 / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy);
  return pts.map(p => ({ x: 0.5 + (p.x - (minX + maxX) / 2) * s, y: 0.5 + (p.y - (minY + maxY) / 2) * s }));
}
