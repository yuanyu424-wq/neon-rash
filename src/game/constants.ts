// Central tuning values + palette for NEON RASH.

export const COLORS = {
  player: 0x00f0ff, // cyan
  playerHex: '#00f0ff',
  enemies: [
    0xff2fd6, // magenta
    0xffb000, // amber
    0x9d4dff, // violet
    0xff3b30, // red
    0x39ff88, // green
    0xff6a00, // orange
  ],
  road: 0x0a0f1e,
  roadEdge: 0x00f0ff,
  ground: 0x05060f,
  sky: 0x070a1a,
  fog: 0x070a1a,
  grid: 0xff2fd6,
  gridAlt: 0x00f0ff,
  sunTop: 0xff9e2f,
  sunBottom: 0xff2fd6,
  white: 0xffffff,
  spark: 0x00f0ff,
} as const

// ---- Driving physics (units are world-units / seconds) ----
export const DRIVE = {
  maxSpeed: 58, // top speed in units/s (~ "300 km/h" on the HUD)
  accel: 24,
  brake: 46,
  naturalDrag: 1.6, // slow drift-down when coasting
  nitroMult: 1.42,
  nitroMax: 100,
  nitroDrain: 42,
  nitroRegen: 9,
  steerAccel: 34,
  steerMax: 15,
  steerFriction: 8, // how fast steering returns to 0
  leanFactor: 0.028, // visual roll per unit of steering
} as const

// ---- World geometry ----
export const WORLD = {
  roadHalf: 7.5, // lateral limit for bikes
  laneCenters: [-6, -2, 2, 6],
  cameraZ: 9.2,
  cameraY: 5.6,
  cameraLookY: 1.1,
  cameraLookZ: -14,
  fogDensity: 0.006,
  horizonZ: -170,
} as const

// ---- Combat ----
export const COMBAT = {
  attackCooldown: 0.42,
  attackRange: 3.7, // lateral reach of the chain whip
  attackZRange: 3.4, // how far ahead/behind an enemy can be and still get hit
  playerDamage: 55,
  playerHp: 100,
  enemyDamage: 13,
  enemyHpBase: 100,
  enemyHpPerWave: 22,
  knockback: 2.4,
  hitEnergyGain: 26, // energy gained per landed hit
  shockwaveCost: 100,
  shockwaveRange: 7.5,
  shockwaveDamage: 55,
  aiAttackCooldown: 2.0,
  aiTelegraph: 0.45,
  aiSwing: 0.16,
  aiRecover: 0.5,
  aiHitChance: 0.78,
} as const

// ---- Waves ----
export function enemiesForWave(wave: number): number {
  return Math.min(2 + wave, 8)
}

export function enemyHpForWave(wave: number): number {
  return COMBAT.enemyHpBase + (wave - 1) * COMBAT.enemyHpPerWave
}

export function enemySpeedForWave(wave: number): number {
  return Math.min(0.8 + wave * 0.05, 1.04) // fraction of player top speed
}

export const SPEED_TO_KMH = 5.2 // HUD display multiplier
