// Sunset Coast Kart Grand Prix - shared tuning constants and the rival roster.
// Everything is plain data so the track builder, physics and renderer agree.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the asphalt, world units
export const CAMERA_H = 1150;
export const CAMERA_DEPTH = 0.84;    // 1 / tan(fieldOfView / 2)
export const PLAYER_Z = CAMERA_H * CAMERA_DEPTH;
export const DRAW_DIST = 110;        // segments drawn ahead
export const FOG_DENSITY = 4.2;

export const MAX_SPEED = SEG_LEN * 62;        // world units per second
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.85;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const OFFROAD_DECEL = -MAX_SPEED * 0.9;
export const CENTRIFUGAL = 0.26;
export const BOOST_MULT = 1.42;

export const TOTAL_LAPS = 3;
export const RACERS = 8;

// The seven rivals: name, kart colours and a base pace factor (1 = player top speed).
export const RIVALS = [
  { name: 'MIO',  body: '#ff5964', trim: '#ffe74c', helmet: '#fff3f3', pace: 0.945 },
  { name: 'KAI',  body: '#3867d6', trim: '#7bed9f', helmet: '#eaf2ff', pace: 0.936 },
  { name: 'ZARA', body: '#8854d0', trim: '#ffd32a', helmet: '#f5efff', pace: 0.928 },
  { name: 'LEO',  body: '#20bf6b', trim: '#ffffff', helmet: '#eafff3', pace: 0.92 },
  { name: 'NINA', body: '#fa8231', trim: '#2d3436', helmet: '#fff4e6', pace: 0.912 },
  { name: 'OTTO', body: '#0fb9b1', trim: '#fed330', helmet: '#e6fffd', pace: 0.902 },
  { name: 'PIP',  body: '#fc5c9c', trim: '#45aaf2', helmet: '#fff0f6', pace: 0.89 },
];

export const PLAYER_STYLE = { name: 'YOU', body: '#f7b731', trim: '#3867d6', helmet: '#ffffff' };

// Sunset palette: warm sky over a teal coast, asphalt tinted violet by the light.
export const PALETTE = {
  skyTop: '#2d1b4e', skyMid: '#8e3b6e', skyLow: '#ff7e5f', horizon: '#feb47b',
  sun: '#ffd97a', sunCore: '#fff3c4',
  sea: '#1d7a8c', seaLight: '#3fb6b2',
  hillFar: '#5b3a6e', hillNear: '#3d2b57',
  roadA: '#4a4458', roadB: '#443e52',
  lane: '#f5e9d3',
  rumbleA: '#e8452c', rumbleB: '#f7f3e9',
  sandA: '#e8b06a', sandB: '#dfa55c',
  grassA: '#2e8b6e', grassB: '#2a7f64',
  fog: '#f2a56b',
};

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}
export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
