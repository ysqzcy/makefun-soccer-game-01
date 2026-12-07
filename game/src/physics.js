// The ball's physics and the pitch's walls: friction, bounces off the
// touchlines, and the two goal mouths, where the ball crosses the line.
// Pure functions over plain objects, so the world can step them.

import { BALL, PITCH } from './config.js';

/** Roll the ball one step: friction, then a bounce off each touchline. */
export function stepBall(ball, dt) {
  const keep = Math.pow(BALL.friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const inMouth = Math.abs(ball.y - (PITCH.top + PITCH.bottom) / 2) < PITCH.goalHalf - BALL.radius;
  // Top and bottom touchlines always bounce.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.7;
  } else if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }
  // The goal lines bounce too, except inside a goal mouth, where the ball
  // sails into the net; the world watches for that crossing.
  if (!inMouth) {
    if (ball.x < PITCH.left + BALL.radius) {
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.7;
    } else if (ball.x > PITCH.right - BALL.radius) {
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
  }
  return ball;
}

/**
 * Which goal, if any, the ball just crossed into: 'home' means the ball
 * entered the home (left) goal, so the away side scored, and vice versa.
 * The net stops it a little past the line.
 */
export function goalScored(ball) {
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  if (Math.abs(ball.y - centreY) >= PITCH.goalHalf) return null;
  if (ball.x < PITCH.left - PITCH.goalDepth) return 'home';
  if (ball.x > PITCH.right + PITCH.goalDepth) return 'away';
  return null;
}

/** Keep a player inside the pitch (goalkeepers stay in their own half). */
export function clampToPitch(player, half = null) {
  const minX = half === 'left' ? PITCH.left : PITCH.left;
  const maxX = half === 'right' ? PITCH.right : PITCH.right;
  player.x = Math.max(minX + 12, Math.min(maxX - 12, player.x));
  player.y = Math.max(PITCH.top + 12, Math.min(PITCH.bottom - 12, player.y));
}

/** Move a player toward a target at up to `speed`, with acceleration. */
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const accel = 1900 * dt;
  player.vx += Math.max(-accel, Math.min(accel, wantX - player.vx));
  player.vy += Math.max(-accel, Math.min(accel, wantY - player.vy));
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player);
}

/** Two players on the pitch never overlap: push them apart. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 30;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
