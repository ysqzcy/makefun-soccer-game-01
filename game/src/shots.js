// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (chase the ball, dribble at goal,
// shoot from range), so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { PITCH, STEP } from './config.js';
import { EVENT_FULL_TIME, EVENT_GOAL, PHASE_CELEBRATION, PHASE_FULL_TIME, PHASE_PLAY } from './world.js';
import { SCREEN_CELEBRATION, SCREEN_FULL_TIME, SCREEN_PLAY } from './render.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

const SAMPLE = STEP;

/** Steer the controlled Cat: chase the ball, dribble at goal, shoot in range. */
function autopilot(state) {
  const controlled = state.controlled;
  const ball = state.ball;
  const goalX = PITCH.right;
  let dx = 0;
  let dy = 0;
  let shoot = false;
  let sprint = false;
  if (!controlled) return { direction: [0, 0], sprint: false, pass: false, shoot: false, shootTarget: null };
  if (state.carrier === controlled) {
    const goalDist = Math.hypot(goalX - controlled.x, CENTRE_Y - controlled.y);
    if (goalDist < 300) shoot = true;
    dx = goalX - controlled.x;
    dy = (CENTRE_Y - controlled.y) * 0.5;
    sprint = true;
  } else {
    dx = ball.x - controlled.x;
    dy = ball.y - controlled.y;
    sprint = true;
  }
  const len = Math.hypot(dx, dy) || 1;
  return { direction: [dx / len, dy / len], sprint, pass: false, shoot, shootTarget: null };
}

/** Run the world forward for up to `seconds`, steering with the autopilot. Returns true when `stopWhen` fired. */
function drive(world, seconds, stopWhen = null) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, autopilot(world.state));
    if (stopWhen && stopWhen(world.state, events)) return true;
  }
  return false;
}

function stageKickoff(world) {
  world.reset();
  // Let the kickoff whistle pass and play open for a second.
  drive(world, 2.2);
  return { screen: SCREEN_PLAY };
}

function stageAttack(world) {
  world.reset();
  // Play forward until the Cats carry the ball into the attacking third.
  const reached = drive(world, 40, (state) => state.carrier && state.carrier.side === 'home' && state.ball.x > 940);
  if (!reached) {
    // The Foxes won it back: re-stage an attack from midfield and play it in
    // briefly — short enough that the press cannot win it back first.
    world.reset();
    const state = world.state;
    const forward = state.teams.home.find((p) => p.role === 'forward' && p.y < CENTRE_Y)
      ?? state.teams.home.find((p) => p.role === 'forward')
      ?? state.teams.home[1];
    forward.x = 880;
    forward.y = 300;
    state.carrier = forward;
    state.controlled = forward;
    state.phase = PHASE_PLAY;
    state.clock = 47.3; // mid-match, so the clock reads like a game in progress
    drive(world, 0.9);
  }
  return { screen: SCREEN_PLAY };
}

function stageGoal(world) {
  world.reset();
  const state = world.state;
  state.phase = PHASE_PLAY;
  state.clock = 63.8; // mid-match, so the clock reads like a game in progress
  // A rising shot, low and hard, past a beaten keeper: the ball is too fast
  // for an outfield player to trap, and the keeper is the wrong side of it.
  const keeper = state.teams.away[0];
  keeper.y = CENTRE_Y - 130;
  state.carrier = null;
  state.ball.x = 950;
  state.ball.y = CENTRE_Y + 40;
  state.ball.z = 0;
  state.ball.vx = 820;
  state.ball.vy = 0;
  state.ball.vz = 170;
  drive(world, 3, (s, events) => (events & EVENT_GOAL) !== 0);
  // Let the celebration run a beat so the banner and the jumping crowd show.
  drive(world, 1.1);
  return { screen: state.phase === PHASE_CELEBRATION ? SCREEN_CELEBRATION : SCREEN_PLAY };
}

function stageFullTime(world) {
  world.reset();
  const state = world.state;
  state.phase = PHASE_PLAY;
  state.score = { home: 2, away: 1 };
  state.clock = 0.6;
  state.carrier = null;
  state.ball.x = 700;
  state.ball.y = CENTRE_Y - 60;
  drive(world, 3, (s, events) => (events & EVENT_FULL_TIME) !== 0);
  return { screen: state.phase === PHASE_FULL_TIME ? SCREEN_FULL_TIME : SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (kickoff, attack, goal or fulltime; any
 * other name is kickoff) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'attack') return stageAttack(world);
  if (name === 'goal') return stageGoal(world);
  if (name === 'fulltime') return stageFullTime(world);
  return stageKickoff(world);
}
