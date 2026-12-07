// The two teams: who stands where, who the player controls, and how the
// computer side plays — pressing, tackling, passing, shooting, and keeping
// goal. The home side (teal) attacks right; the away side (orange) attacks
// left. Each side has a goalkeeper and four outfield players.

import { FORMATION, PITCH, PLAYER } from './config.js';
import { moveToward } from './physics.js';

const HOME = 'home';
const AWAY = 'away';

/** A fresh player: position, velocity, stamina and a tackle timer. */
function makePlayer(side, role, number, x, y) {
  return {
    side,
    role,
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    tackleCooldown: 0,
    // Where the player is running to, for the little direction tick drawn under them.
    faceX: side === HOME ? 1 : -1,
    faceY: 0,
  };
}

export function createTeams() {
  const teams = { home: [], away: [] };
  for (const side of [HOME, AWAY]) {
    const attackRight = side === HOME;
    const goalX = attackRight ? PITCH.left : PITCH.right;
    const list = [];
    list.push(makePlayer(side, 'goalkeeper', 1, goalX + (attackRight ? 26 : -26), (PITCH.top + PITCH.bottom) / 2));
    FORMATION.forEach((spot, index) => {
      const fx = attackRight ? spot.x : 1 - spot.x;
      list.push(makePlayer(
        side,
        spot.role,
        index + 2,
        PITCH.left + fx * (PITCH.right - PITCH.left),
        PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
      ));
    });
    teams[side] = list;
  }
  return teams;
}

/** Put both teams on their kickoff spots; the kicking side's forward takes the ball. */
export function resetPositions(teams, kickoffSide) {
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  for (const side of [HOME, AWAY]) {
    const attackRight = side === HOME;
    const goalX = attackRight ? PITCH.left : PITCH.right;
    teams[side].forEach((player, index) => {
      player.vx = 0;
      player.vy = 0;
      player.stamina = PLAYER.staminaMax;
      player.tackleCooldown = 0;
      if (player.role === 'goalkeeper') {
        player.x = goalX + (attackRight ? 26 : -26);
        player.y = centreY;
      } else {
        const spot = FORMATION[index - 1];
        const fx = attackRight ? spot.x : 1 - spot.x;
        player.x = PITCH.left + fx * (PITCH.right - PITCH.left);
        player.y = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
      }
    });
  }
  // The kicking side's first forward stands on the ball at the centre spot.
  const kicker = teams[kickoffSide].find((p) => p.role === 'forward');
  kicker.x = PITCH.left + (PITCH.right - PITCH.left) / 2 - (kickoffSide === HOME ? 24 : -24);
  kicker.y = centreY;
  return kicker;
}

export function nearestPlayer(players, x, y, outfieldOnly = false) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (outfieldOnly && player.role === 'goalkeeper') continue;
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

/** The teammate a pass should go to: the most open one up the pitch. */
export function bestPassTarget(team, from, attackRight) {
  let best = null;
  let bestScore = -Infinity;
  for (const player of team) {
    if (player === from || player.role === 'goalkeeper') continue;
    // Prefer teammates ahead of the ball and in space.
    const ahead = attackRight ? player.x - from.x : from.x - player.x;
    const score = ahead * 1.2 - Math.abs(player.y - from.y) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = player;
    }
  }
  return best;
}

/** A goalkeeper shuffles along the goal line tracking the ball, and rushes out when it is close. */
function updateGoalkeeper(player, ball, dt) {
  const ownGoalX = player.side === HOME ? PITCH.left : PITCH.right;
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  const distToBall = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (distToBall < 190 && ball.vx !== 0) {
    // Rush: cut the angle, then hold.
    moveToward(player, ball.x, ball.y, PLAYER.speed * 1.15, dt);
  } else {
    const guardX = ownGoalX + (player.side === HOME ? 30 : -30);
    const guardY = centreY + (ball.y - centreY) * 0.45;
    moveToward(player, guardX, guardY, PLAYER.speed * 0.8, dt);
  }
  player.faceX = player.side === HOME ? 1 : -1;
}

/**
 * Drive one computer-controlled outfield player for a step. `attackRight` is
 * the direction its side attacks. Returns 'shoot' when it decides to shoot,
 * 'pass' when it decides to pass, else null.
 */
function updateOutfield(player, state, dt) {
  const { ball, carrier, random } = state;
  const attackRight = player.side === HOME;
  const goalX = attackRight ? PITCH.right : PITCH.left;
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  const myTeam = state.teams[player.side];
  const hasBall = carrier === player;

  if (hasBall) {
    // With the ball: drive at goal, shoot from range, pass if a tackle is coming.
    const goalDist = Math.hypot(goalX - player.x, centreY - player.y);
    const presser = nearestPlayer(state.teams[player.side === HOME ? AWAY : HOME], player.x, player.y, true);
    const pressed = presser && Math.hypot(presser.x - player.x, presser.y - player.y) < 70;
    if (goalDist < 330 && random.next() < dt * 2.2) return 'shoot';
    if (pressed && random.next() < dt * 1.4) return 'pass';
    // Dribble toward goal, arcing away from the nearest opponent.
    let ty = centreY + (player.y - centreY) * 0.4;
    if (presser) ty += player.y < presser.y ? -90 : 90;
    const tx = goalX + (attackRight ? -60 : 60);
    moveToward(player, tx, ty, PLAYER.speed * 0.92, dt);
    player.faceX = attackRight ? 1 : -1;
    return null;
  }

  // Without the ball: the closest two press the carrier, the rest hold a
  // shifted formation — defenders drop, forwards push up for the outlet.
  const carrierX = ball.x;
  const carrierY = ball.y;
  const mates = myTeam.filter((p) => p !== player && p.role !== 'goalkeeper');
  const myRank = mates
    .map((p) => Math.hypot(p.x - carrierX, p.y - carrierY))
    .filter((d) => d < Math.hypot(player.x - carrierX, player.y - carrierY)).length;
  if (myRank < 2 && carrier && carrier.side !== player.side) {
    // Press: run at the carrier, sprinting if fresh.
    const speed = player.stamina > 25 ? PLAYER.speed * 1.25 : PLAYER.speed;
    moveToward(player, carrierX, carrierY, speed, dt);
  } else {
    // Hold shape, shifted a little toward the ball.
    const spot = FORMATION[(player.number - 2) % FORMATION.length];
    const fx = attackRight ? spot.x : 1 - spot.x;
    const baseX = PITCH.left + fx * (PITCH.right - PITCH.left);
    const baseY = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
    const shiftX = (ball.x - (PITCH.left + PITCH.right) / 2) * 0.22;
    const shiftY = (ball.y - centreY) * 0.18;
    moveToward(player, baseX + shiftX, baseY + shiftY, PLAYER.speed * 0.7, dt);
  }
  player.faceX = attackRight ? 1 : -1;
  return null;
}

/**
 * Step every player the human is not controlling. Returns the AI's decisions
 * for the world to act on: { shoot: player|null, pass: player|null }.
 */
export function updateComputerPlayers(state, controlled, dt) {
  const decisions = { shoot: null, pass: null };
  for (const side of [HOME, AWAY]) {
    for (const player of state.teams[side]) {
      if (player === controlled) continue;
      if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
      if (player.role === 'goalkeeper') {
        updateGoalkeeper(player, state.ball, dt);
      } else {
        const decision = updateOutfield(player, state, dt);
        if (decision === 'shoot' && !decisions.shoot) decisions.shoot = player;
        if (decision === 'pass' && !decisions.pass) decisions.pass = player;
      }
    }
  }
  return decisions;
}

/** Sprinting drains stamina, jogging refills it; returns the speed multiplier. */
export function sprintMultiplier(player, wantsSprint, dt) {
  if (wantsSprint && player.stamina > 1) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    return PLAYER.sprintMultiplier;
  }
  player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  return 1;
}
