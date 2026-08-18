import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

import {
  COLORS,
  COMBAT,
  DRIVE,
  WORLD,
  enemiesForWave,
} from './constants'
import { Input } from './Input'
import { AudioEngine } from '../audio/AudioEngine'
import { Environment } from '../world/Environment'
import { Effects } from '../effects/Effects'
import { PlayerBike } from '../entities/PlayerBike'
import { AIBike } from '../entities/AIBike'
import type { BikeScheme } from '../entities/Bike'
import { UI } from '../ui/UI'

type GameState = 'menu' | 'playing' | 'gameover'

const BEST_KEY = 'neon-rash-best'

function safeGetBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}

function safeSetBest(v: number) {
  try {
    localStorage.setItem(BEST_KEY, String(v))
  } catch {
    /* ignore */
  }
}

export class Game {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private clock = new THREE.Clock()

  private input = new Input()
  private audio = new AudioEngine()
  private ui: UI
  private env = new Environment()
  private effects = new Effects()

  private player: PlayerBike
  private playerLight: THREE.PointLight
  private enemies: AIBike[] = []

  private state: GameState = 'menu'
  private paused = false
  private wave = 1
  private score = 0
  private best = 0
  private intermission = 0
  private shake = 0
  private elapsed = 0

  private camX = 0
  private fov = 70

  constructor(container: HTMLElement) {
    this.best = safeGetBest()

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    container.appendChild(this.renderer.domElement)

    this.scene.background = new THREE.Color(COLORS.sky)
    this.scene.fog = new THREE.FogExp2(COLORS.fog, WORLD.fogDensity)

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500)
    this.camera.position.set(0, WORLD.cameraY, WORLD.cameraZ)
    this.camera.lookAt(0, WORLD.cameraLookY, WORLD.cameraLookZ)

    // lights
    this.scene.add(new THREE.HemisphereLight(0x33406b, 0x0a0a14, 0.7))
    const moon = new THREE.DirectionalLight(0x8fa8ff, 0.5)
    moon.position.set(6, 18, -6)
    this.scene.add(moon)

    // post-processing
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      1.05,
      0.55,
      0.62
    )
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    // world + effects
    this.scene.add(this.env.root, this.effects.root)

    // player
    this.player = new PlayerBike({ primary: COLORS.player, secondary: 0x9d4dff })
    this.scene.add(this.player.group)
    this.playerLight = new THREE.PointLight(COLORS.player, 2.2, 9, 2)
    this.playerLight.position.set(0, 0.5, 0)
    this.player.group.add(this.playerLight)

    this.ui = new UI(this.input)
    this.ui.onStart = () => this.startGame()
    this.ui.onRestart = () => this.startGame()
    this.ui.onMenu = () => this.toMenu()
    this.ui.onResume = () => this.setPaused(false)

    this.input.attach()
    window.addEventListener('resize', this.onResize)
    this.ui.showMenu()

    this.renderer.setAnimationLoop(this.tick)
  }

  // ------------------------------------------------------------------
  // Flow
  // ------------------------------------------------------------------
  private startGame() {
    this.audio.init()
    this.clearEnemies()
    this.scene.remove(this.player.group)
    this.player = new PlayerBike({ primary: COLORS.player, secondary: 0x9d4dff })
    // keep light attached to the new player
    this.playerLight = new THREE.PointLight(COLORS.player, 2.2, 9, 2)
    this.playerLight.position.set(0, 0.5, 0)
    this.player.group.add(this.playerLight)
    this.scene.add(this.player.group)

    this.wave = 1
    this.score = 0
    this.intermission = 0
    this.shake = 0
    this.spawnWave(1)
    this.state = 'playing'
    this.paused = false
    this.ui.hideMenu()
    this.ui.hideResult()
    this.ui.hidePause()
    this.ui.showHUD()
    this.ui.showAnnounce('WAVE 1', 'cyan', 1500)
  }

  private toMenu() {
    this.clearEnemies()
    this.state = 'menu'
    this.paused = false
    this.ui.hideResult()
    this.ui.showMenu()
    this.audio.setEngine(0, false)
  }

  private gameOver() {
    this.state = 'gameover'
    this.audio.gameOver()
    this.audio.setEngine(0, false)
    this.effects.explosion(this.player.x, 1.2, this.player.z, COLORS.player)
    this.effects.debris.spawn(this.player.x, 1, this.player.z, COLORS.player, 16)
    this.shake = 1.4
    this.scene.remove(this.player.group)
    if (this.score > this.best) {
      this.best = this.score
      safeSetBest(this.best)
    }
    this.ui.showResult(this.wave, this.score, this.best)
  }

  private setPaused(p: boolean) {
    if (this.state !== 'playing') return
    this.paused = p
    if (p) {
      this.ui.showPause()
      this.audio.setEngine(0, false)
    } else {
      this.ui.hidePause()
    }
  }

  private spawnWave(wave: number) {
    const count = enemiesForWave(wave)
    const lanes = [...WORLD.laneCenters].sort(() => Math.random() - 0.5)
    for (let i = 0; i < count; i++) {
      const color = COLORS.enemies[i % COLORS.enemies.length]
      const scheme: BikeScheme = { primary: color, secondary: 0xffffff }
      const e = new AIBike(scheme, wave)
      e.x = lanes[i % lanes.length] + (Math.random() - 0.5) * 1.2
      e.z = -2.5 + Math.random() * 5
      e.group.position.set(e.x, 0, e.z)
      this.scene.add(e.group)
      this.enemies.push(e)
    }
  }

  private clearEnemies() {
    for (const e of this.enemies) this.scene.remove(e.group)
    this.enemies = []
  }

  // ------------------------------------------------------------------
  // Combat
  // ------------------------------------------------------------------
  private nearestEnemySide(): number {
    let best: AIBike | null = null
    let bestD = Infinity
    for (const e of this.enemies) {
      if (!e.alive) continue
      const d = Math.abs(e.x - this.player.x)
      if (d < bestD && Math.abs(e.z - this.player.z) < COMBAT.attackZRange * 1.4) {
        bestD = d
        best = e
      }
    }
    if (!best) return 1
    return Math.sign(best.x - this.player.x) || 1
  }

  private playerAttack() {
    if (!this.player.canAttack()) return
    const side = this.nearestEnemySide()
    this.player.attack(side)
    this.audio.whoosh()
    const px = this.player.x
    const pz = this.player.z
    for (const e of this.enemies) {
      if (!e.alive) continue
      const dx = e.x - px
      const dz = Math.abs(e.z - pz)
      const onSide = side === 1 ? dx >= -0.6 : dx <= 0.6
      if (onSide && Math.abs(dx) <= COMBAT.attackRange && dz <= COMBAT.attackZRange) {
        this.hitEnemy(e, Math.sign(dx) || side)
      }
    }
  }

  private hitEnemy(e: AIBike, dir: number) {
    e.takeHit(dir)
    this.effects.spark(e.x, 1.0, e.z, e.scheme.primary, 18)
    this.audio.hit()
    this.shake = Math.min(1.2, this.shake + 0.22)
    this.player.gainEnergy(COMBAT.hitEnergyGain)
    if (e.isDead) this.killEnemy(e)
  }

  private shockwave() {
    if (!this.player.shockwaveReady) return
    this.player.useShockwave()
    this.audio.shockwave()
    this.shake = Math.min(1.4, this.shake + 0.5)
    this.effects.shockwaves.spawn(this.player.x, this.player.z, COLORS.player, COMBAT.shockwaveRange, 0.5)
    this.effects.spark(this.player.x, 1.0, this.player.z, COLORS.player, 42)
    for (const e of this.enemies) {
      if (!e.alive) continue
      const dx = e.x - this.player.x
      const dz = e.z - this.player.z
      if (Math.hypot(dx, dz) <= COMBAT.shockwaveRange) {
        const dir = Math.sign(dx) || (Math.random() < 0.5 ? -1 : 1)
        e.damage(COMBAT.shockwaveDamage, dir, 1.7)
        if (e.isDead) this.killEnemy(e)
        else this.effects.spark(e.x, 1.0, e.z, e.scheme.primary, 14)
      }
    }
  }

  private killEnemy(e: AIBike) {
    this.effects.explosion(e.x, 1.2, e.z, e.scheme.primary)
    this.audio.explosion()
    this.shake = Math.min(1.5, this.shake + 0.55)
    this.score++
    this.scene.remove(e.group)
  }

  private onWaveCleared() {
    this.ui.showAnnounce('WAVE CLEAR', 'magenta', 1700)
    this.audio.waveClear()
    this.intermission = 1.9
  }

  // ------------------------------------------------------------------
  // Frame
  // ------------------------------------------------------------------
  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.elapsed += dt

    if (this.state === 'playing' && !this.paused) {
      this.update(dt)
    } else if (this.state === 'menu') {
      this.updateMenu(dt)
    }

    // particles/debris/rings always animate (explosions persist into gameover)
    this.effects.update(dt)
    this.composer.render()
  }

  private updateMenu(dt: number) {
    const t = this.elapsed
    // ambient cruise so the menu has motion
    this.player.speed = 24
    this.player.steerVel = Math.sin(t * 0.4) * 3
    this.player.step(dt)
    this.env.update(dt, 24)

    this.camera.position.x = Math.sin(t * 0.3) * 1.4
    this.camera.position.y = WORLD.cameraY + Math.sin(t * 0.5) * 0.2
    this.camera.position.z = WORLD.cameraZ
    this.camera.lookAt(0, 1.2, -14)
  }

  private update(dt: number) {
    const input = this.input

    if (input.consumeAction('pause')) this.setPaused(true)
    if (input.consumeAction('attack')) this.playerAttack()
    if (input.consumeAction('shockwave')) this.shockwave()

    // player
    this.player.update(dt, input)

    // world + environment scroll
    this.env.update(dt, this.player.speed)

    // enemies
    const playerAlive = this.player.hp > 0
    let hitPlayer = false
    let hitDir = 1
    for (const e of this.enemies) {
      if (!e.alive) continue
      const r = e.update(dt, this.player.x, this.player.z, this.player.speed, this.wave, playerAlive)
      if (r.hitPlayer) {
        hitPlayer = true
        hitDir = Math.sign(this.player.x - e.x) || 1
      }
    }

    // separation between enemies
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i]
        const b = this.enemies[j]
        if (!a.alive || !b.alive) continue
        const dx = b.x - a.x
        const dz = b.z - a.z
        const d = Math.hypot(dx, dz)
        if (d < 1.5 && d > 0.001) {
          const push = (1.5 - d) * 0.5
          const nx = dx / d
          a.x -= nx * push
          b.x += nx * push
        }
      }
    }

    if (hitPlayer && playerAlive) {
      this.player.hp -= COMBAT.enemyDamage
      this.player.applyKnock(hitDir, 1.1)
      this.ui.flashDamage()
      this.shake = Math.min(1.2, this.shake + 0.3)
      this.audio.hit()
      this.effects.spark(this.player.x, 1.1, this.player.z, COLORS.player, 14)
      if (this.player.hp <= 0) {
        this.player.hp = 0
        this.gameOver()
        return
      }
    }

    // cleanup dead enemies + check wave clear
    const before = this.enemies.length
    this.enemies = this.enemies.filter((e) => e.alive)
    if (before > this.enemies.length && this.enemies.length === 0 && this.intermission <= 0) {
      this.onWaveCleared()
    }

    // wave progression
    if (this.intermission > 0) {
      this.intermission -= dt
      if (this.intermission <= 0) {
        this.wave++
        this.spawnWave(this.wave)
        this.ui.showAnnounce(`WAVE ${this.wave}`, this.wave % 2 === 0 ? 'magenta' : 'cyan', 1500)
      }
    }

    // exhaust flames
    const nitro = input.wantsNitro && this.player.nitro > 0 && input.wantsThrottle
    if (this.player.speed > 6) {
      const rate = nitro ? 3 : this.player.speed > 40 ? 1 : 0
      for (let i = 0; i < rate; i++) {
        this.effects.flame(this.player.x, 0.6, this.player.z + 2.1, nitro ? 0xffffff : this.player.scheme.secondary, 1)
      }
    }

    // audio + camera + HUD
    const speedNorm = this.player.speed / DRIVE.maxSpeed
    this.audio.setEngine(speedNorm, nitro)

    this.updateCamera(dt, speedNorm, nitro)
    this.ui.setHUD({
      speed: this.player.kmh,
      hp: this.player.hp / this.player.maxHp,
      nitro: this.player.nitro / DRIVE.nitroMax,
      energy: this.player.energy / COMBAT.shockwaveCost,
      wave: this.wave,
      score: this.score,
      shockwaveReady: this.player.shockwaveReady,
    })

    this.input.endFrame()
  }

  private updateCamera(dt: number, speedNorm: number, nitro: boolean) {
    const targetX = this.player.x * 0.55
    this.camX += (targetX - this.camX) * Math.min(1, dt * 6)

    // speed shake + FOV
    this.shake = Math.max(0, this.shake - dt * 2.2)
    const sx = (Math.random() - 0.5) * this.shake * 0.6
    const sy = (Math.random() - 0.5) * this.shake * 0.4
    const bob = Math.sin(this.elapsed * (4 + speedNorm * 10)) * 0.06 * speedNorm

    this.camera.position.x = this.camX + sx
    this.camera.position.y = WORLD.cameraY + bob + sy
    this.camera.position.z = WORLD.cameraZ

    const look = new THREE.Vector3(this.player.x * 0.75, WORLD.cameraLookY, WORLD.cameraLookZ)
    this.camera.lookAt(look)

    const targetFov = 70 + speedNorm * 15 + (nitro ? 7 : 0)
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 4)
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov
      this.camera.updateProjectionMatrix()
    }
  }

  private onResize = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    this.composer.setSize(w, h)
  }
}
