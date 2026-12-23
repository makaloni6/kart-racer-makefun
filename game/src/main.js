// Boot and the one loop: read input, step the race in fixed 1/60 s steps, paint the 3D scene and the overlay.
// Screens: title -> race (countdown, racing) -> results, with pause over a race.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createCamera } from './render/camera.js';
import { createGraphics } from './render/gl.js';
import { createHud, text } from './render/hud.js';
import { createMenus } from './render/menus.js';
import { createScene } from './render/scene.js';
import { stageShot } from './shots.js';
import { createRace, stepRace } from './sim/race.js';
import { createTrack } from './track/harborTrack.js';

const MAX_FRAME = 0.1;
const params = new URLSearchParams(window.location.search);
const world = document.getElementById('world');
const overlay = document.getElementById('overlay');
const status = document.getElementById('status');
const pen = overlay.getContext('2d');
const track = createTrack();

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || null;
  } catch {
    return null;
  }
}

function saveBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(seconds));
  } catch {
    // Storage can be switched off; the best time then lasts for this visit.
  }
}

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  for (const canvas of [world, overlay]) {
    canvas.style.width = `${1280 * scale}px`;
    canvas.style.height = `${720 * scale}px`;
    canvas.width = Math.round(1280 * scale * ratio);
    canvas.height = Math.round(720 * scale * ratio);
  }
}

function boot(graphics) {
  const scene = createScene(graphics, track);
  const camera = createCamera();
  const hud = createHud(track);
  const menus = createMenus();
  const audio = createAudio();
  const input = createInput(overlay);
  const newSeed = () => Number(params.get('seed')) || Math.floor(Math.random() * 1e9);

  let screen = 'title';
  let race = createRace(track, newSeed());
  let best = readBest();
  let isRecord = false;
  let resultsDelay = 0;
  let clock = 0;
  let accumulator = 0;
  let last = performance.now();
  let useItem = false;
  // A title-screen race runs behind the menu with everyone on autopilot.
  race.countdown = 0;

  function announce(words) {
    status.textContent = words;
  }

  function startRace() {
    race = createRace(track, newSeed());
    camera.reset();
    hud.reset();
    menus.clear();
    isRecord = false;
    accumulator = 0;
    screen = 'race';
    announce('Race starting. Three laps.');
  }

  function finishRace() {
    screen = 'results';
    resultsDelay = 1.6;
    const time = race.player.finishTime;
    isRecord = best === null || time < best;
    if (isRecord) {
      best = time;
      saveBest(time);
    }
    announce(`Finished in place ${race.player.place}.`);
  }

  function act(action) {
    audio.start();
    if (action === 'mute') audio.toggleMute();
    else if (screen === 'title' && (action === 'confirm' || action === 'start')) startRace();
    else if (screen === 'race' && action === 'pause') screen = 'paused';
    else if (screen === 'paused' && (action === 'pause' || action === 'resume' || action === 'confirm')) {
      screen = 'race';
      menus.clear();
    } else if (action === 'restart' && screen !== 'title') startRace();
    else if (screen === 'results' && action === 'confirm' && resultsDelay <= 0) startRace();
    else if (screen === 'race' && action === 'item') useItem = true;
  }

  function step() {
    let controls = null;
    if (screen === 'race') {
      controls = input.driving();
      if (controls) controls.useItem = useItem;
      useItem = false;
    }
    stepRace(race, controls, STEP);
    scene.step(race, STEP);
    if (screen === 'title') return;
    hud.react(race);
    audio.react(race);
    for (const e of race.events) if (e.kart === race.player && (e.type === 'hit' || e.type === 'splash' || e.type === 'bump')) camera.kick(e.type === 'bump' ? 0.25 : 0.9);
    if (screen === 'race' && race.phase === 'finished') finishRace();
  }

  function view(dt) {
    const aspect = 1280 / 720;
    if (screen === 'title') return camera.orbit(race.order[2], clock, aspect);
    if (screen === 'results' && resultsDelay <= 0) return camera.orbit(race.player, clock, aspect, 2.9);
    if (race.phase === 'countdown') return camera.gridSweep(race, aspect);
    return camera.chase(race.player, dt, aspect);
  }

  function paint(dt) {
    const lens = view(dt);
    scene.draw(race, lens, clock, dt);
    pen.setTransform(overlay.width / 1280, 0, 0, overlay.height / 720, 0, 0);
    pen.clearRect(0, 0, 1280, 720);
    if (screen === 'title') menus.title(pen, best, input.pointer());
    else if (screen === 'results' && resultsDelay <= 0) menus.results(pen, race, best, isRecord, input.pointer());
    else {
      hud.draw(pen, race, lens, clock);
      if (screen === 'results') text(pen, 'FINISH!', 640, 340, 130, '#ffd23c', 'center');
      if (screen === 'paused') menus.pause(pen, input.pointer());
    }
    if (audio.isMuted()) text(pen, 'MUTED [M]', 640, 708, 16, '#cfe6ff', 'center');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    for (const press of input.takePresses()) act(press);
    for (const click of input.takeClicks()) act(menus.hit(click.x, click.y) ?? 'item');
    if (screen !== 'paused') {
      clock += dt;
      resultsDelay -= screen === 'results' ? dt : 0;
      accumulator += dt;
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    }
    audio.update(race, screen === 'race');
    paint(screen === 'paused' ? 0 : dt);
  }

  const shot = params.get('shot');
  if (shot) {
    const staged = stageShot(shot, {
      createRace: (seed) => {
        startRace();
        race = createRace(track, seed);
        return race;
      },
      step,
      tick(dt) {
        clock += dt;
        view(dt);
      },
      autopilot() {
        input.driving = () => null;
      },
      showResults() {
        resultsDelay = 0;
      },
    });
    announce(`Shot ${shot}: ${staged}`);
    requestAnimationFrame(() => {
      paint(STEP);
      requestAnimationFrame(() => {
        paint(0);
        window.__shotReady = true;
      });
    });
    return;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'race') screen = 'paused';
  });
  // Read-only view of the running race for the browser check in tools/.
  window.kiteHarbor = { state: () => ({ screen, race, best }) };
  announce('Kite Harbor GP. Press Enter to race.');
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);
const graphics = createGraphics(world);
if (graphics) boot(graphics);
else status.className = 'shown';
