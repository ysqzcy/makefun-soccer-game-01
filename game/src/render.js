// Everything the eye sees: the stands and their crowd, the marked pitch and
// goals, the two teams in readable kits, the ball, the scoreboard and clock,
// and the title, goal and full-time screens. The canvas is a fixed 1280x720
// logical area; CSS scales it to the window.

import { BALL, FONT, PALETTE, PITCH, TEAM } from './config.js';
import { bestPassTarget } from './teams.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CELEBRATION = 'celebration';
export const SCREEN_FULL_TIME = 'fulltime';
export const SCREEN_PAUSED = 'paused';

const W = 1280;
const H = 720;
const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

/** Deterministic crowd: one dot per seat, with a shirt colour and a phase. */
function makeCrowd(random) {
  const dots = [];
  const shirts = ['#f2f5f7', '#ffc93d', '#ff7a3d', '#19b8a6', '#e5534b', '#7aa5ff', '#f2a6c8'];
  const rows = [
    { y: 34, from: 60, to: 1220, step: 17 },
    { y: 58, from: 60, to: 1220, step: 17 },
    { y: 82, from: 60, to: 1220, step: 17 },
    { y: 648, from: 60, to: 1220, step: 17 },
    { y: 672, from: 60, to: 1220, step: 17 },
    { y: 694, from: 60, to: 1220, step: 17 },
  ];
  for (const row of rows) {
    for (let x = row.from; x <= row.to; x += row.step) {
      dots.push({ x: x + random.range(-3, 3), y: row.y + random.range(-3, 3), colour: random.pick(shirts), phase: random.range(0, Math.PI * 2) });
    }
  }
  return dots;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const crowd = makeCrowd(random);

  function drawCrowd(now, excitement) {
    for (const dot of crowd) {
      const jump = excitement > 0.35 ? Math.abs(Math.sin(now * 9 + dot.phase)) * 10 * excitement : 0;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mown stripes.
    const stripeW = (PITCH.right - PITCH.left) / 12;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE_X, PITCH.top);
    ctx.lineTo(CENTRE_X, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE_Y - 150, 150, 300);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE_Y - 88, 62, 176);
      // Penalty spot and arc.
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CENTRE_Y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CENTRE_Y, 82, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.top, PITCH.bottom]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      // Net: a shallow box behind the line, with a mesh.
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(Math.min(x0, x0 + dir * PITCH.goalDepth), CENTRE_Y - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const gx = x0 + dir * (PITCH.goalDepth * i) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, CENTRE_Y - PITCH.goalHalf);
        ctx.lineTo(gx, CENTRE_Y + PITCH.goalHalf);
        ctx.stroke();
      }
      for (let i = 1; i < 8; i += 1) {
        const gy = CENTRE_Y - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(x0 + dir * PITCH.goalDepth, gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, CENTRE_Y - PITCH.goalHalf);
      ctx.lineTo(x0 + dir * PITCH.goalDepth, CENTRE_Y - PITCH.goalHalf);
      ctx.lineTo(x0 + dir * PITCH.goalDepth, CENTRE_Y + PITCH.goalHalf);
      ctx.lineTo(x0, CENTRE_Y + PITCH.goalHalf);
      ctx.stroke();
    }
  }

  function drawPlayer(player, controlled, now) {
    const team = TEAM[player.side];
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 13, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // The controlled player gets a gold ring and a bouncing marker.
    if (player === controlled) {
      const bob = Math.sin(now * 5) * 3;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 30 + bob);
      ctx.lineTo(player.x - 7, player.y - 40 + bob);
      ctx.lineTo(player.x + 7, player.y - 40 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Kit: a circle with a dark rim and the shirt number.
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Facing tick.
    const len = Math.hypot(player.faceX, player.faceY) || 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + (player.faceX / len) * 20, player.y + (player.faceY / len) * 20);
    ctx.stroke();
  }

  function drawBall(ball) {
    // Shadow stays on the grass; the ball lifts with its hop.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.55;
    const scale = 1 + ball.z / 220;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballPanel;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon and seams, so it reads at speed.
    ctx.fillStyle = PALETTE.ballPanel;
    ctx.beginPath();
    ctx.arc(ball.x, by, 3.4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5.5 * scale, by - 4 * scale, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 5.5 * scale, by - 3 * scale, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x, by + 6 * scale, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const panelW = 460;
    const panelH = 56;
    const x = (W - panelW) / 2;
    const y = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, panelW, panelH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(x, y, panelW, panelH, 12);
    ctx.stroke();
    // Team chips.
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAM.home.colour;
    ctx.fillText(TEAM.home.short, x + 108, y + panelH / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAM.away.colour;
    ctx.fillText(TEAM.away.short, x + panelW - 108, y + panelH / 2);
    // Score.
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score.home}  –  ${state.score.away}`, x + panelW / 2, y + panelH / 2 + 1);
    // Clock, under the scoreboard.
    const remaining = Math.max(0, Math.ceil(state.clock));
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    ctx.fillStyle = PALETTE.panel;
    roundRect(x + panelW / 2 - 52, y + panelH + 4, 104, 28, 9);
    ctx.fill();
    ctx.fillStyle = remaining <= 10 ? '#ff6b5e' : PALETTE.text;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(`${mm}:${ss}`, x + panelW / 2, y + panelH + 19);
  }

  function drawStamina(player) {
    if (!player) return;
    const x = 24;
    const y = H - 44;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x - 8, y - 8, 216, 34, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', x, y + 1);
    const w = 120;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(x + 62, y - 6, w, 12, 6);
    ctx.fill();
    ctx.fillStyle = player.stamina > 30 ? PALETTE.gold : '#ff6b5e';
    roundRect(x + 62, y - 6, Math.max(4, (w * player.stamina) / 100), 12, 6);
    ctx.fill();
  }

  function drawHint() {
    const text = 'WASD / arrows move · Shift sprint · X pass · Space / click shoot · P pause · M mute';
    ctx.font = '13px ' + FONT;
    const w = ctx.measureText(text).width + 24;
    ctx.fillStyle = PALETTE.panel;
    roundRect(W - 24 - w, H - 38, w, 24, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(242,245,247,0.85)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W - 36, H - 26);
  }

  function banner(text, sub, colour) {
    ctx.fillStyle = 'rgba(8,16,28,0.55)';
    ctx.fillRect(0, H / 2 - 92, W, 184);
    ctx.fillStyle = colour;
    ctx.font = 'bold 84px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H / 2 - 18);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '22px ' + FONT;
      ctx.fillText(sub, W / 2, H / 2 + 52);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    draw(state, screen, ui) {
      const now = ui.now / 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, W, H);
      drawCrowd(now, state.excitement);
      drawPitch();
      drawGoals();
      // Pass lane: a faint dotted line from the carrier to the open teammate.
      if (screen === SCREEN_PLAY && state.carrier && state.carrier.side === 'home') {
        const target = bestPassTarget(state.teams.home, state.carrier, true);
        if (target) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 8]);
          ctx.beginPath();
          ctx.moveTo(state.carrier.x, state.carrier.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      const all = [...state.teams.home, ...state.teams.away].sort((a, b) => a.y - b.y);
      for (const player of all) drawPlayer(player, screen === SCREEN_PLAY ? state.controlled : null, now);
      drawBall(state.ball);
      drawScoreboard(state);

      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawStamina(state.controlled);
        drawHint();
      }
      if (screen === SCREEN_TITLE) {
        ctx.fillStyle = 'rgba(8,16,28,0.62)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 92px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BACKSTREET CUP', W / 2, 236);
        ctx.fillStyle = PALETTE.text;
        ctx.font = '26px ' + FONT;
        ctx.fillText('Five-a-side street soccer — Harbor Cats vs Ember Foxes', W / 2, 306);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '19px ' + FONT;
        ctx.fillText('First to 3 goals, or the best score when the 2:00 clock runs out.', W / 2, 348);
        ctx.fillStyle = PALETTE.text;
        ctx.font = 'bold 20px ' + FONT;
        ctx.fillText('WASD / arrows to move · Shift to sprint · X to pass · Space or click to shoot', W / 2, 420);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 24px ' + FONT;
        ctx.fillText(ui.muted ? 'Press Enter or click to kick off  ·  M unmutes' : 'Press Enter or click to kick off', W / 2, 492);
        if (ui.best) {
          ctx.fillStyle = PALETTE.muted;
          ctx.font = '16px ' + FONT;
          ctx.fillText(ui.best, W / 2, 536);
        }
      } else if (screen === SCREEN_CELEBRATION) {
        const scorer = TEAM[state.lastScorer ?? 'home'];
        banner('GOAL!', `${scorer.name} score — ${state.score.home} : ${state.score.away}`, scorer.colour);
      } else if (screen === SCREEN_FULL_TIME) {
        ctx.fillStyle = 'rgba(8,16,28,0.66)';
        ctx.fillRect(0, 0, W, H);
        const result = state.result;
        const title = result === 'draw' ? 'DRAW!' : result === 'home' ? 'CATS WIN!' : 'FOXES WIN!';
        const colour = result === 'draw' ? PALETTE.text : TEAM[result].colour;
        ctx.fillStyle = colour;
        ctx.font = 'bold 88px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, W / 2, 250);
        ctx.fillStyle = PALETTE.text;
        ctx.font = 'bold 40px ' + FONT;
        ctx.fillText(`${TEAM.home.name}  ${state.score.home}  –  ${state.score.away}  ${TEAM.away.name}`, W / 2, 340);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '20px ' + FONT;
        const line = result === 'draw'
          ? 'Honours even after two minutes of street soccer.'
          : result === 'home'
            ? 'The Harbor Cats take the Backstreet Cup.'
            : 'The Ember Foxes steal it at the death.';
        ctx.fillText(line, W / 2, 396);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 22px ' + FONT;
        ctx.fillText('Press R or click to play again', W / 2, 470);
      } else if (screen === SCREEN_PAUSED) {
        banner('PAUSED', 'Press P or Esc to carry on', PALETTE.text);
      }
    },
  };
}
