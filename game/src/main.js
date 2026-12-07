// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, celebration, paused and full time.
//
// ?seed=N fixes the match. ?shot=kickoff|attack|goal|fulltime (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULL_TIME, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_TACKLE, EVENT_WHISTLE, PHASE_CELEBRATION, PHASE_FULL_TIME } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_CELEBRATION, SCREEN_FULL_TIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { now: performance.now(), muted: audio.isMuted(), best: readBest() });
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
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.setExcitement(0.15);
    announce('Playing. Harbor Cats versus Ember Foxes. First to 3, or best score at 2:00.');
  }

  function endMatch() {
    screen = SCREEN_FULL_TIME;
    const state = world.state;
    const line = state.result === 'draw'
      ? `Draw ${state.score.home}-${state.score.away}`
      : `${state.result === 'home' ? 'Harbor Cats' : 'Ember Foxes'} won ${state.score.home}-${state.score.away}`;
    if (!best || state.score.home > 0 || state.result === 'home') {
      best = line;
      saveBest(best);
    }
    announce(`Full time. ${line}. Press R to play again.`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) audio.kick(events & EVENT_SAVE ? 0.5 : 1);
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_TACKLE) audio.kick(0.5);
    if (events & EVENT_GOAL) {
      audio.goal();
      const state = world.state;
      announce(`Goal! ${state.lastScorer === 'home' ? 'Harbor Cats' : 'Ember Foxes'} score. ${state.score.home} - ${state.score.away}.`);
    }
    if (events & EVENT_WHISTLE) audio.whistle(false);
    if (events & EVENT_FULL_TIME) {
      audio.whistle(true);
      endMatch();
    }
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen === SCREEN_FULL_TIME) startMatch();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_FULL_TIME)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    const state = world.state;
    const mouse = input.takeMouse();
    // A click during play aims a shot at that spot on the pitch.
    let shootTarget = null;
    if (mouse.clicked && screen === SCREEN_PLAY && state.carrier === state.controlled) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      shootTarget = { x: mouse.x * scaleX, y: mouse.y * scaleY };
    }
    const events = world.step(STEP, {
      direction: input.direction(),
      sprint: input.sprinting(),
      pass: Boolean(actions & ACTION_PASS),
      shoot: Boolean(actions & ACTION_SHOOT),
      shootTarget,
    });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const state = world.state;
    let drawScreen = screen;
    if (screen === SCREEN_PLAY && state.phase === PHASE_CELEBRATION) drawScreen = SCREEN_CELEBRATION;
    else if (screen === SCREEN_PLAY && state.phase === PHASE_FULL_TIME) drawScreen = SCREEN_FULL_TIME;
    renderer.draw(state, drawScreen, { now, muted: audio.isMuted(), best });
    audio.setExcitement(state.excitement);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Backstreet Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

// The state is exposed for play-testing in the browser console, in both modes.
window.__game = world;

if (shot) runShot(shot);
else runGame();
