// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and mission over.
//
// ?seed=N fixes the Reach. ?shot=start|play|survey|complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COLLECT, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_SELL, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  renderer.snapCamera();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { score: world.score(), muted: false, waypoint: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart 5 planets, catalogue 3 anomalies, earn 600 credits.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(world.state.won ? `Survey complete. Score ${score}.` : `Mission over. Score ${score}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_DISCOVER) audio.discover();
    if (events & EVENT_COLLECT) audio.collect();
    if (events & EVENT_SELL) audio.sell();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_WIN) audio.win();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen === SCREEN_PLAY) {
        const m = input.mouse();
        const point = renderer.screenToWorld(m.x, m.y);
        // Clicking a body in scan range scans it; anywhere else sets the autopilot.
        const ship = world.state.ship;
        const near = [...world.state.planets, ...world.state.anomalies].some(
          (b) => Math.hypot((b.x ?? 0) - point.x, (b.y ?? 0) - point.y) < 70
            && Math.hypot((b.x ?? 0) - ship.x, (b.y ?? 0) - ship.y) < 320,
        );
        if (near) {
          playEvents(world.scan());
          if (world.state.over) endGame();
        } else {
          input.setWaypoint(point);
        }
        return;
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) {
      playEvents(world.scan());
      if (world.state.over) endGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The Reach drifts behind the title: planets orbit, nothing else runs —
      // the mission clock only starts when the player launches.
      world.drift(STEP);
      return;
    }
    const dir = input.direction(world.state.ship);
    const events = world.step(STEP, { ux: dir.ux, uy: dir.uy, brake: input.brake(), scan: false });
    playEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, {
      score: world.score(),
      muted,
      waypoint: input.waypoint(),
    });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Meridian Drift. Press Space or click to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
