// Sunset Coast Kart Grand Prix - game state, physics, race logic and the frame loop.
// A pseudo-3D kart racer: 8 karts, 3 laps, star pickups, boost pads and AI rivals
// around a coastal circuit at sunset. Static files only, no network, no libraries.

import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAMERA_H, CAMERA_DEPTH, PLAYER_Z, DRAW_DIST,
  FOG_DENSITY, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_LIMIT, OFFROAD_DECEL,
  CENTRIFUGAL, BOOST_MULT, TOTAL_LAPS, RIVALS, PLAYER_STYLE, clamp, lerp, overlap,
} from './config.js';
import { buildTrack, findSegment, trackOutline } from './track.js';
import { drawSky, drawSegment, drawSprite, drawKart, drawStar } from './render.js';
import { drawHud, drawCountdown, drawTitle, drawResults, drawPaused, drawTouchButtons, ordinal } from './hud.js';
import { Input } from './input.js';
import { KartAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

const audio = new KartAudio();

const game = {
  state: 'title',           // title | countdown | racing | paused | finished
  track: buildTrack(seed),
  outline: null,
  racers: [],
  player: null,
  position: 8,
  finalPosition: 8,
  standings: [],
  raceTime: 0,
  lapTime: 0,
  lapStart: 0,
  countdown: 0,
  lastCountStage: 4,
  skyOffset: 0,
  hillOffset: 0,
  message: '',
  messageT: 0,
  wrongWay: false,
  shake: 0,
  confetti: [],
  time: 0,
  maxSpeed: MAX_SPEED,
  touchMode: false,
};
game.outline = trackOutline(game.track);
game.track.segments[0].finishLine = true;
game.track.segments[1].finishLine = true;

function makeRacer(style, isPlayer, slot) {
  const row = Math.floor(slot / 2);
  return {
    style, isPlayer,
    progress: -520 - row * 620,                 // grid slots behind the start line
    offset: slot % 2 === 0 ? -0.46 : 0.46,      // left / right of the grid
    speed: 0,
    lap: 1,
    stars: 0,
    boostMeter: 30,
    boostTime: 0,
    bestLap: 0,
    finished: false,
    finishTime: 0,
    wander: Math.random() * Math.PI * 2,
    number: slot + 1,
  };
}

function resetRace() {
  game.racers = RIVALS.map((style, i) => makeRacer(style, false, i));
  game.player = makeRacer(PLAYER_STYLE, true, 7);
  game.player.offset = 0.46;
  game.racers.push(game.player);
  for (const seg of game.track.segments) for (const star of seg.stars) star.taken = false;
  game.raceTime = 0;
  game.lapTime = 0;
  game.lapStart = 0;
  game.message = '';
  game.messageT = 0;
  game.confetti = [];
  game.shake = 0;
  updateStandings();
}

function say(message, seconds = 2.2) {
  game.message = message;
  game.messageT = seconds;
  statusEl.textContent = message;
}

function startCountdown() {
  resetRace();
  game.state = 'countdown';
  game.countdown = 3.6;
  game.lastCountStage = 4;
  statusEl.textContent = 'Race starting. Countdown.';
}

function updateStandings() {
  game.standings = [...game.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  game.position = game.standings.indexOf(game.player) + 1;
}

// ---- physics ---------------------------------------------------------------

function playerSegment() { return findSegment(game.track, game.player.progress); }

function updatePlayer(dt) {
  const p = game.player;
  const seg = playerSegment();
  const speedRatio = p.speed / MAX_SPEED;
  const boosting = (input.boosting && p.boostMeter > 0) || p.boostTime > 0;
  if (input.boosting && p.boostMeter > 0 && p.speed > MAX_SPEED * 0.25) {
    p.boostMeter = Math.max(0, p.boostMeter - 42 * dt);
    p.boostTime = Math.max(p.boostTime, 0.12);
  }
  if (p.boostTime > 0) p.boostTime -= dt;
  const topSpeed = MAX_SPEED * (boosting ? BOOST_MULT : 1);

  const steer = input.steer;
  const dx = dt * 2.15 * (0.3 + 0.7 * Math.min(1, Math.abs(speedRatio)));
  if (p.speed > 0 || steer !== 0) p.offset += dx * steer;
  // Curves push the kart outward; the driver corrects with steering.
  p.offset -= dx * speedRatio * seg.curve * CENTRIFUGAL;
  p.offset = clamp(p.offset, -2.3, 2.3);
  game.steerVisual = lerp(game.steerVisual || 0, steer, Math.min(1, dt * 10));

  if (input.throttle) p.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
  else if (input.braking) p.speed += BRAKE * dt;
  else p.speed += DECEL * dt;

  const offRoad = Math.abs(p.offset) > 1;
  if (offRoad && p.speed > OFFROAD_LIMIT) {
    p.speed += OFFROAD_DECEL * dt;
    game.shake = Math.max(game.shake, 3.2);
  }
  p.speed = clamp(p.speed, 0, topSpeed);
  if (!boosting && p.speed > MAX_SPEED) p.speed = Math.max(MAX_SPEED, p.speed - MAX_SPEED * 0.55 * dt);

  const before = p.progress;
  p.progress += p.speed * dt;
  game.skyOffset += seg.curve * speedRatio * dt * 46;
  game.hillOffset += seg.curve * speedRatio * dt * 92;

  collectPickups(seg);
  collideWithRivals(dt);
  checkLapCrossing(before);
  audio.setEngine(Math.min(1.3, p.speed / MAX_SPEED), boosting, true);
  game.boostingNow = boosting && p.speed > 0;
}

function collectPickups(seg) {
  const p = game.player;
  for (const star of seg.stars) {
    if (!star.taken && overlap(p.offset, 0.62, star.offset, 0.5, 1)) {
      star.taken = true;
      p.stars += 1;
      p.boostMeter = clamp(p.boostMeter + 34, 0, 100);
      say(`★ Star! Boost ${Math.round(p.boostMeter)}%`, 1.4);
      audio.pickup();
    }
  }
  if (seg.boostPad && Math.abs(p.offset) < 0.85 && p.speed > MAX_SPEED * 0.3) {
    if (p.boostTime <= 0.05) audio.boostPad();
    p.boostTime = Math.max(p.boostTime, 1.05);
  }
}

function collideWithRivals(dt) {
  const p = game.player;
  for (const r of game.racers) {
    if (r.isPlayer || r.finished) continue;
    const dz = r.progress - p.progress;
    if (Math.abs(dz) < SEG_LEN * 1.15 && overlap(p.offset, 0.66, r.offset, 0.66, 1)) {
      if (p.speed > r.speed) {
        p.speed = Math.max(r.speed * 0.82, p.speed * 0.62);
        game.shake = Math.max(game.shake, 5);
        audio.bump();
        say(`Bump! ${r.style.name} holds the line`, 1.3);
      }
      p.offset += (p.offset < r.offset ? -1 : 1) * dt * 1.6;
      r.offset += (r.offset < p.offset ? -1 : 1) * dt * 0.7;
    }
  }
}

function checkLapCrossing(before) {
  const p = game.player;
  const lapLen = game.track.length;
  const newLap = Math.floor(p.progress / lapLen) + 1;
  if (newLap !== p.lap && p.progress > 0) {
    const lapDuration = game.raceTime - game.lapStart;
    if (p.lap >= 1 && lapDuration > 5) {
      if (!p.bestLap || lapDuration < p.bestLap) p.bestLap = lapDuration;
    }
    game.lapStart = game.raceTime;
    p.lap = newLap;
    for (const seg of game.track.segments) for (const star of seg.stars) star.taken = false;
    if (p.progress >= TOTAL_LAPS * lapLen) { finishRace(); return; }
    if (p.lap === TOTAL_LAPS) { say('FINAL LAP!', 2.6); audio.lap(); }
    else if (p.lap > 1) { say(`Lap ${p.lap} — ${ordinal(game.position)} place`, 2.2); audio.lap(); }
  }
  void before;
}

function updateRivals(dt) {
  const p = game.player;
  for (const r of game.racers) {
    if (r.isPlayer || r.finished) continue;
    const seg = findSegment(game.track, r.progress);
    const diff = r.progress - p.progress;
    const rubber = clamp(1 - diff / 260000, 0.95, 1.045);
    const curveSlow = 1 - Math.min(0.16, Math.abs(seg.curve) * 0.016);
    const target = MAX_SPEED * r.style.pace * rubber * curveSlow;
    const accel = r.speed < target ? ACCEL * 0.82 : BRAKE * 0.5;
    r.speed = clamp(r.speed + accel * dt, 0, MAX_SPEED * 1.05);
    // Wander between racing lines, favouring the inside of corners.
    r.wander += dt * (0.35 + (r.number % 3) * 0.11);
    const wanted = clamp(Math.sin(r.wander) * 0.62 - seg.curve * 0.07, -0.82, 0.82);
    r.offset = lerp(r.offset, wanted, Math.min(1, dt * 0.55));
    r.progress += r.speed * dt;
    r.lap = Math.floor(r.progress / game.track.length) + 1;
    if (r.progress >= TOTAL_LAPS * game.track.length) {
      r.finished = true;
      r.finishTime = game.raceTime;
    }
  }
}

function finishRace() {
  const p = game.player;
  p.finished = true;
  p.finishTime = game.raceTime;
  // Estimate remaining rivals' times so the results board is complete.
  for (const r of game.racers) {
    if (!r.finished) {
      const remaining = TOTAL_LAPS * game.track.length - r.progress;
      r.finishTime = game.raceTime + remaining / Math.max(1, MAX_SPEED * r.style.pace * 0.94);
      r.finished = true;
      r.estimated = true;
    }
  }
  updateStandings();
  game.finalPosition = game.position;
  game.state = 'finished';
  audio.fanfare();
  audio.setEngine(0, false, false);
  say(`Finished ${ordinal(game.finalPosition)}!`, 4);
  for (let i = 0; i < 160; i++) {
    game.confetti.push({
      x: Math.random() * VIEW_W, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 150,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
      color: ['#ffe74c', '#ff5964', '#7bed9f', '#40e0ff', '#fc5c9c'][i % 5],
      w: 7 + Math.random() * 7,
    });
  }
}

// ---- rendering -------------------------------------------------------------

function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
  point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_W * VIEW_W / 2);
}

function render() {
  const p = game.player;
  const cameraZ = ((p.progress - PLAYER_Z) % game.track.length + game.track.length) % game.track.length;
  const baseSeg = findSegment(game.track, cameraZ);
  const basePercent = (((cameraZ % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const pSeg = playerSegment();
  const pPercent = (((p.progress % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(pSeg.p1.world.y, pSeg.p2.world.y, pPercent);
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;

  ctx.save();
  ctx.translate(0, shakeY);
  drawSky(ctx, game.skyOffset, game.hillOffset, game.time);

  // Karts grouped by segment for the back-to-front pass.
  const kartsBySeg = new Map();
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const idx = findSegment(game.track, r.progress).index;
    if (!kartsBySeg.has(idx)) kartsBySeg.set(idx, []);
    kartsBySeg.get(idx).push(r);
  }

  let maxy = VIEW_H;
  let x = 0;
  let dx = -(baseSeg.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = game.track.segments[(baseSeg.index + n) % game.track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2));
    seg.clip = maxy;
    const camX = p.offset * ROAD_W - x;
    const camY = CAMERA_H + playerY;
    const camZ = cameraZ - (seg.looped ? game.track.length : 0);
    project(seg.p1, camX, camY, camZ);
    project(seg.p2, camX - dx, camY, camZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    drawSegment(ctx, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    maxy = seg.p1.screen.y;
    drawn.push(seg);
  }

  // Sprites, stars and rival karts, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.screen.scale;
    const roadScreenW = seg.p1.screen.w;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, seg.clip);
    ctx.clip();
    for (const sprite of seg.sprites) {
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_W * VIEW_W / 2;
      drawSprite(ctx, sprite, destX, seg.p1.screen.y, 0.085, roadScreenW);
    }
    for (const star of seg.stars) {
      if (star.taken) continue;
      const destX = seg.p1.screen.x + scale * star.offset * ROAD_W * VIEW_W / 2;
      const r = clamp(scale * 620 * VIEW_W / 2, 2, 54);
      const bobY = Math.sin(game.time * 3.2 + star.spin) * r * 0.22;
      drawStar(ctx, destX, seg.p1.screen.y - r * 1.15 + bobY, r, game.time * 2.6 + star.spin);
    }
    const karts = kartsBySeg.get(seg.index) || [];
    for (const r of karts) {
      const destX = seg.p1.screen.x + scale * r.offset * ROAD_W * VIEW_W / 2;
      const w = clamp(scale * 700 * VIEW_W / 2, 4, 430);
      const bounce = Math.sin(game.time * 18 + r.number * 2) * Math.min(3, r.speed / MAX_SPEED * 3);
      drawKart(ctx, destX, seg.p1.screen.y, w, r.style, {
        steer: clamp(-seg.curve * 0.12, -0.7, 0.7), bounce,
        label: w > 90 ? r.style.name : null, number: r.number,
      });
    }
    ctx.restore();
  }

  // Player kart, anchored low-centre with steering lean and speed bounce.
  const speedRatio = p.speed / MAX_SPEED;
  const bounce = Math.sin(game.time * (10 + speedRatio * 16)) * (1 + speedRatio * 2.4)
    + (Math.abs(p.offset) > 1 && p.speed > 0 ? (Math.random() - 0.5) * 5 : 0);
  const playerScreenX = VIEW_W / 2 + (game.steerVisual || 0) * 26;
  drawKart(ctx, playerScreenX, VIEW_H - 38, 336, PLAYER_STYLE, {
    steer: game.steerVisual || 0,
    boost: game.boostingNow ? 1 : 0,
    bounce,
    number: 8,
  });
  ctx.restore();

  drawConfetti();
  if (game.state === 'title') drawTitle(ctx, game, game.time);
  else {
    if (game.state !== 'finished') drawHud(ctx, game);
    if (game.state === 'countdown') drawCountdown(ctx, game);
    if (game.state === 'paused') drawPaused(ctx);
    if (game.state === 'finished') drawResults(ctx, game);
  }
  if (game.touchMode && (game.state === 'racing' || game.state === 'countdown')) {
    input.setTouchButtons(drawTouchButtons(ctx, input));
  }
}

function drawConfetti() {
  if (!game.confetti.length) return;
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2);
    ctx.restore();
  }
}

// ---- frame loop ------------------------------------------------------------

let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  game.time += dt;
  if (game.messageT > 0) game.messageT -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 14);
  for (const c of game.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > VIEW_H + 30) { c.y = -30; c.x = Math.random() * VIEW_W; }
  }

  if (shot) { /* frozen scene for screenshots */ }
  else if (game.state === 'countdown') {
    game.countdown -= dt;
    const stage = Math.ceil(game.countdown - 0.6);
    if (stage !== game.lastCountStage && stage >= 0 && stage <= 3) {
      game.lastCountStage = stage;
      audio.countBeep(stage === 0);
    }
    // Revving on the grid: tiny speed wiggle, no progress.
    game.player.speed = input.throttle ? MAX_SPEED * 0.02 : 0;
    if (game.countdown <= 0) {
      game.state = 'racing';
      game.lapStart = 0;
      say('GO!', 1.2);
    }
  } else if (game.state === 'racing') {
    game.raceTime += dt;
    game.lapTime = game.raceTime - game.lapStart;
    updatePlayer(dt);
    updateRivals(dt);
    updateStandings();
  } else if (game.state === 'finished') {
    // Coast to a stop behind the results board.
    game.player.speed = Math.max(0, game.player.speed - MAX_SPEED * 0.3 * dt);
    game.player.progress += game.player.speed * dt;
  }

  render();
  requestAnimationFrame(frame);
}

// ---- input wiring ----------------------------------------------------------

const input = new Input(canvas, (key, point) => {
  audio.ensure();
  if (point) game.touchMode = true;
  if (key === 'm') { say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.2); return; }
  if (game.state === 'title' && (key === 'enter' || key === ' ' || key === 'pointer')) {
    audio.click();
    startCountdown();
  } else if (game.state === 'finished' && (key === 'r' || key === 'enter' || key === 'pointer')) {
    audio.click();
    startCountdown();
  } else if ((game.state === 'racing' || game.state === 'countdown') && key === 'p') {
    game.state = 'paused';
    audio.setEngine(0, false, false);
  } else if (game.state === 'paused' && key === 'p') {
    game.state = 'racing';
  } else if (key === 'r' && game.state !== 'title') {
    startCountdown();
  }
});
window.addEventListener('touchstart', () => { game.touchMode = true; }, { passive: true });

// Deterministic scenes for screenshots: ?shot=cover|race|boost|finish
function setupShot(kind) {
  resetRace();
  const lapLen = game.track.length;
  if (kind === 'cover') {
    game.state = 'countdown';
    game.countdown = 2.55;
    game.player.speed = 0;
  } else if (kind === 'race' || kind === 'boost') {
    game.state = 'racing';
    game.raceTime = 74.3;
    game.lapStart = 38.1;
    game.lapTime = 36.2;
    game.player.bestLap = 55.8;
    game.player.progress = lapLen * 1.42;
    game.player.lap = 2;
    game.player.offset = kind === 'boost' ? 0.18 : -0.22;
    game.player.speed = MAX_SPEED * (kind === 'boost' ? 1.3 : 0.94);
    game.player.stars = kind === 'boost' ? 5 : 3;
    game.player.boostMeter = kind === 'boost' ? 62 : 44;
    game.player.boostTime = kind === 'boost' ? 1.4 : 0;
    game.boostingNow = kind === 'boost';
    game.steerVisual = 0.45;
    const gaps = [2600, 1500, 700, -900, -2100, -3600, -5200];
    game.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.progress = game.player.progress + gaps[i];
      r.offset = [-0.5, 0.42, -0.12, 0.55, -0.62, 0.2, -0.35][i];
      r.speed = MAX_SPEED * 0.92;
      r.lap = 2;
    });
    say(kind === 'boost' ? '★ BOOST!' : 'Lap 2 — 4th place', 3);
    updateStandings();
  } else if (kind === 'finish') {
    game.state = 'racing';
    game.raceTime = 171.6;
    game.player.progress = lapLen * 2.985;
    game.player.lap = 3;
    game.player.stars = 9;
    game.player.bestLap = 54.2;
    game.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.progress = game.player.progress + [-26000, -34000, -43000, -52000, -62000, -73000, -85000][i];
      r.speed = MAX_SPEED * 0.9;
    });
    finishRace();
    game.confetti.forEach(c => { c.y = Math.random() * VIEW_H * 0.7; });
  }
}

resetRace();
const shot = params.get('shot');
if (shot) setupShot(shot);

// Exposed for automated self-tests and debugging; not used by gameplay.
window.__kart = {
  get state() { return game.state; },
  get position() { return game.position; },
  get lap() { return game.player.lap; },
  get speed() { return Math.round(game.player.speed); },
  get progress() { return Math.round(game.player.progress); },
  get offset() { return Number(game.player.offset.toFixed(3)); },
  get stars() { return game.player.stars; },
  get trackLength() { return game.track.length; },
  start: () => startCountdown(),
};

requestAnimationFrame(frame);
