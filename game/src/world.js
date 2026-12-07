// The match itself: kickoff, play, goal celebrations and full time, over
// the teams and the ball. One fixed step moves the controlled player, runs
// the computer side, settles possession, tackles, passes and shots, and
// ticks the clock. Events come back as a bit mask.

import { BALL, CELEBRATION_SECONDS, GOALS_TO_WIN, MATCH_SECONDS, PITCH, PLAYER, STEP } from './config.js';
import { goalScored, separatePlayers, stepBall } from './physics.js';
import { bestPassTarget, createTeams, nearestPlayer, resetPositions, sprintMultiplier, updateComputerPlayers } from './teams.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_FULL_TIME = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;
export const EVENT_WHISTLE = 32;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_CELEBRATION = 'celebration';
export const PHASE_FULL_TIME = 'fulltime';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

export function createWorld(random) {
  const state = {
    random,
    teams: createTeams(),
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
    carrier: null,
    intended: null, // the pass receiver the ball is travelling to
    controlled: null,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseTime: 0,
    lastScorer: null,
    excitement: 0.15,
    switchCooldown: 0,
    result: null, // 'home' | 'away' | 'draw', set at full time
  };
  resetMatch(state, 'home');
  return { state, reset: () => resetMatch(state, 'home'), step: (dt, input) => stepWorld(state, dt, input) };
}

/** A fresh match: home kicks off, score and clock reset. */
function resetMatch(state, kickoffSide) {
  const kicker = resetPositions(state.teams, kickoffSide);
  state.ball.x = (PITCH.left + PITCH.right) / 2;
  state.ball.y = CENTRE_Y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.carrier = kicker;
  state.intended = null;
  state.controlled = kicker;
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_SECONDS;
  state.phase = PHASE_KICKOFF;
  state.phaseTime = 0;
  state.lastScorer = null;
  state.excitement = 0.15;
  state.result = null;
  return state;
}

/** Who the human drives: the carrier when we have the ball, else the nearest outfield Cat to it. */
function pickControlled(state) {
  if (state.switchCooldown > 0) return state.controlled;
  let next = state.controlled;
  if (state.carrier && state.carrier.side === 'home' && state.carrier.role !== 'goalkeeper') {
    next = state.carrier;
  } else {
    const near = nearestPlayer(state.teams.home, state.ball.x, state.ball.y, true);
    if (near) next = near;
  }
  if (next !== state.controlled) state.switchCooldown = 0.35;
  state.controlled = next;
  return next;
}

/** Put the ball at the carrier's feet, just ahead of where they face. */
function dribbleBall(state) {
  const carrier = state.carrier;
  const ball = state.ball;
  const dirX = carrier.faceX;
  const dirY = carrier.faceY;
  const len = Math.hypot(dirX, dirY) || 1;
  ball.x = carrier.x + (dirX / len) * BALL.dribbleOffset;
  ball.y = carrier.y + (dirY / len) * BALL.dribbleOffset;
  ball.z = 0;
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
}

/** Launch the ball from `from` toward a point, with a little lift on shots. */
function launchBall(state, from, tx, ty, speed, lift) {
  const ball = state.ball;
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.x = from.x + (dx / len) * (BALL.dribbleOffset + 4);
  ball.y = from.y + (dy / len) * (BALL.dribbleOffset + 4);
  state.carrier = null;
}

function shootAtGoal(state, shooter, targetX = null, targetY = null) {
  const attackRight = shooter.side === 'home';
  const goalX = attackRight ? PITCH.right : PITCH.left;
  const spread = state.random.range(-0.6, 0.6);
  const ty = targetY ?? CENTRE_Y + spread * PITCH.goalHalf;
  const tx = targetX ?? goalX + (attackRight ? 40 : -40);
  launchBall(state, shooter, tx, ty, BALL.shotSpeed, state.random.range(140, 260));
  state.intended = null;
  return EVENT_KICK;
}

function passBall(state, passer) {
  const attackRight = passer.side === 'home';
  const target = bestPassTarget(state.teams[passer.side], passer, attackRight);
  if (!target) return EVENT_NONE;
  // Lead the receiver a little along their run.
  const tx = target.x + target.vx * 0.25;
  const ty = target.y + target.vy * 0.25;
  launchBall(state, passer, tx, ty, BALL.passSpeed, 0);
  state.intended = target;
  return EVENT_KICK;
}

/** A loose ball is won by the first player close enough and slow enough to trap it. */
function settleLooseBall(state) {
  const ball = state.ball;
  if (state.carrier) return EVENT_NONE;
  const speed = Math.hypot(ball.vx, ball.vy);
  const all = [...state.teams.home, ...state.teams.away];
  for (const player of all) {
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const reach = state.intended === player ? 46 : PLAYER.controlRadius;
    if (dist < reach && (speed < 420 || state.intended === player || player.role === 'goalkeeper')) {
      // A goalkeeper smothers a hard shot: a save, then they play it out.
      if (player.role === 'goalkeeper' && speed > 420) {
        state.carrier = player;
        state.intended = null;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        return EVENT_SAVE;
      }
      state.carrier = player;
      state.intended = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return EVENT_NONE;
    }
  }
  return EVENT_NONE;
}

/** Defenders next to the carrier try to nick the ball away. */
function tryTackles(state, dt) {
  if (!state.carrier) return EVENT_NONE;
  const carrier = state.carrier;
  const opponents = state.teams[carrier.side === 'home' ? 'away' : 'home'];
  for (const defender of opponents) {
    if (defender.tackleCooldown > 0) continue;
    const dist = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
    if (dist < PLAYER.tackleRadius && state.random.next() < dt * 2.4) {
      defender.tackleCooldown = PLAYER.tackleCooldown;
      state.carrier = defender;
      state.intended = null;
      state.ball.vx = defender.vx * 0.5;
      state.ball.vy = defender.vy * 0.5;
      return EVENT_TACKLE;
    }
  }
  return EVENT_NONE;
}

function endMatch(state) {
  state.phase = PHASE_FULL_TIME;
  state.phaseTime = 0;
  state.carrier = null;
  state.result = state.score.home > state.score.away ? 'home' : state.score.away > state.score.home ? 'away' : 'draw';
  return EVENT_FULL_TIME | EVENT_WHISTLE;
}

function stepWorld(state, dt, input) {
  let events = EVENT_NONE;
  state.phaseTime += dt;
  state.excitement = Math.max(0.12, state.excitement - dt * 0.06);
  if (state.switchCooldown > 0) state.switchCooldown -= dt;

  if (state.phase === PHASE_FULL_TIME) return events;

  if (state.phase === PHASE_CELEBRATION) {
    // The ball rests in the net; the crowd jumps. Then the other side kicks off,
    // unless someone just reached the goal target — then the whistle ends it.
    if (state.phaseTime >= CELEBRATION_SECONDS) {
      if (state.result) return endMatch(state);
      const conceding = state.lastScorer === 'home' ? 'away' : 'home';
      const kicker = resetPositions(state.teams, conceding);
      state.ball.x = (PITCH.left + PITCH.right) / 2;
      state.ball.y = CENTRE_Y;
      state.ball.z = 0;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      state.carrier = kicker;
      state.intended = null;
      state.controlled = kicker;
      state.phase = PHASE_KICKOFF;
      state.phaseTime = 0;
      events |= EVENT_WHISTLE;
    }
    return events;
  }

  if (state.phase === PHASE_KICKOFF) {
    // A short whistle-to-play beat, then the match is live.
    if (state.phaseTime >= 0.7) {
      state.phase = PHASE_PLAY;
      state.phaseTime = 0;
    }
    return events;
  }

  // ---- PHASE_PLAY ----
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    return endMatch(state);
  }

  const controlled = pickControlled(state);

  // The human's player: move, sprint, pass, shoot.
  if (controlled) {
    const [dx, dy] = input.direction;
    const sprint = input.sprint && (dx !== 0 || dy !== 0);
    const speed = PLAYER.speed * sprintMultiplier(controlled, sprint, dt);
    const accel = 1900 * dt;
    const wantX = dx * speed;
    const wantY = dy * speed;
    controlled.vx += Math.max(-accel, Math.min(accel, wantX - controlled.vx));
    controlled.vy += Math.max(-accel, Math.min(accel, wantY - controlled.vy));
    controlled.x += controlled.vx * dt;
    controlled.y += controlled.vy * dt;
    if (dx !== 0 || dy !== 0) {
      controlled.faceX = dx;
      controlled.faceY = dy;
    }
    // Keep the human inside the pitch.
    controlled.x = Math.max(PITCH.left + 12, Math.min(PITCH.right - 12, controlled.x));
    controlled.y = Math.max(PITCH.top + 12, Math.min(PITCH.bottom - 12, controlled.y));

    if (state.carrier === controlled) {
      if (input.pass) events |= passBall(state, controlled);
      else if (input.shoot) events |= shootAtGoal(state, controlled);
      else if (input.shootTarget) {
        events |= shootAtGoal(state, controlled, input.shootTarget.x, input.shootTarget.y);
      }
    } else if (input.shoot && state.carrier === null) {
      // No one has it: a lunge at the loose ball.
      controlled.vx += dx * 60;
      controlled.vy += dy * 60;
    }
  }

  // The computer side: everyone the human is not driving.
  const decisions = updateComputerPlayers(state, controlled, dt);
  if (decisions.shoot) events |= shootAtGoal(state, decisions.shoot);
  if (decisions.pass) events |= passBall(state, decisions.pass);

  // Goalkeepers who smothered a shot hold it a beat, then play it out to a defender.
  for (const side of ['home', 'away']) {
    const keeper = state.teams[side][0];
    if (state.carrier === keeper && state.random.next() < dt * 1.1) {
      events |= passBall(state, keeper);
    }
  }

  // Ball: carried, or rolling free.
  if (state.carrier) {
    dribbleBall(state);
  } else {
    stepBall(state.ball, dt);
    // The ball's little hop: rise, fall, land.
    if (state.ball.z > 0 || state.ball.vz !== 0) {
      state.ball.vz -= 900 * dt;
      state.ball.z += state.ball.vz * dt;
      if (state.ball.z <= 0) {
        state.ball.z = 0;
        state.ball.vz = 0;
      }
    }
    events |= settleLooseBall(state);
  }

  events |= tryTackles(state, dt);
  separatePlayers([...state.teams.home, ...state.teams.away]);

  // A goal: the ball crossed a line inside the mouth.
  const scored = state.carrier ? null : goalScored(state.ball);
  if (scored) {
    const scorer = scored === 'home' ? 'away' : 'home';
    state.score[scorer] += 1;
    state.lastScorer = scorer;
    state.excitement = 1;
    state.phase = PHASE_CELEBRATION;
    state.phaseTime = 0;
    state.carrier = null;
    state.intended = null;
    events |= EVENT_GOAL;
    if (state.score[scorer] >= GOALS_TO_WIN) {
      // The celebration still plays; the whistle comes when it ends.
      state.result = scorer;
    }
  }

  return events;
}

export { STEP };
