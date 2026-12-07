// Backstreet Cup — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch, in logical pixels. Goals sit on the left and right ends. */
export const PITCH = {
  width: 1280,
  height: 720,
  // The touchlines: the playable rectangle inside the crowd stands.
  left: 90,
  right: 1190,
  top: 110,
  bottom: 610,
  goalHalf: 95, // half the height of a goal mouth
  goalDepth: 26,
};

/** A match lasts this long (real seconds) unless someone reaches the goal target first. */
export const MATCH_SECONDS = 120;
/** First to this many goals ends the match early. */
export const GOALS_TO_WIN = 3;
/** How long the GOAL! celebration holds play, in seconds. */
export const CELEBRATION_SECONDS = 2.6;

export const PLAYER = {
  radius: 15,
  // Base run speed, pixels per second; sprint multiplies it while stamina lasts.
  speed: 235,
  sprintMultiplier: 1.45,
  acceleration: 1900,
  // Stamina: 100 at kickoff, drains while sprinting, refills while jogging.
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 15,
  // How close a player must be to take the ball, and how long a tackle is "hot".
  controlRadius: 30,
  tackleRadius: 34,
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 9,
  // Velocity is multiplied by this every second (rolling friction).
  friction: 0.62,
  // A dribbled ball is glued just ahead of its carrier, at this offset.
  dribbleOffset: 24,
  // A shot's speed, and how much a pass leads its receiver.
  shotSpeed: 780,
  passSpeed: 520,
  // Loose balls slow down fast enough that a chase is winnable.
  maxSpeed: 900,
};

export const TEAM = {
  home: { name: 'Harbor Cats', short: 'HBR', colour: '#19b8a6', dark: '#0d7a6e', trim: '#eafaf7' },
  away: { name: 'Ember Foxes', short: 'EMB', colour: '#ff7a3d', dark: '#c24e12', trim: '#fff3e8' },
};

/** Formation spots (fractions of the pitch) for the four outfield players. */
export const FORMATION = [
  { x: 0.30, y: 0.30, role: 'defender' },
  { x: 0.30, y: 0.70, role: 'defender' },
  { x: 0.58, y: 0.25, role: 'forward' },
  { x: 0.58, y: 0.75, role: 'forward' },
];

export const PALETTE = {
  backdrop: '#0c1420',
  stand: '#16233a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.85)',
  net: 'rgba(255,255,255,0.55)',
  ball: '#f5f2e8',
  ballPanel: '#22242a',
  text: '#f2f5f7',
  muted: '#9fb0c3',
  panel: 'rgba(8, 16, 28, 0.82)',
  gold: '#ffc93d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest win margin) is kept between visits, this browser only. */
export const BEST_KEY = 'backstreet-cup.best';
