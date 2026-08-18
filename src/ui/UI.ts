import { Input } from '../game/Input'

export interface HUDState {
  speed: number
  hp: number // 0..1
  nitro: number // 0..1
  energy: number // 0..1
  wave: number
  score: number
  shockwaveReady: boolean
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

export class UI {
  readonly root: HTMLElement
  private hud: HTMLElement
  private speedoVal: HTMLElement
  private hpFill: HTMLElement
  private nitroFill: HTMLElement
  private energyFill: HTMLElement
  private energyRow: HTMLElement
  private waveLabel: HTMLElement
  private scoreLabel: HTMLElement
  private announce: HTMLElement
  private announceTimer = 0
  private damage: HTMLElement
  private menu: HTMLElement
  private result: HTMLElement
  private pause: HTMLElement

  constructor(input: Input) {
    this.root = document.getElementById('ui-root')!
    this.root.innerHTML = ''

    this.root.append(el('div', 'crt'), el('div', 'vignette'))
    this.damage = el('div', 'damage-flash')
    this.root.append(this.damage)

    // ---- HUD ----
    this.hud = el('div', 'hud hidden')

    const bars = el('div', 'bars')
    const hpRow = this.barRow('HP', 'hp', '#ff2d55')
    this.hpFill = hpRow.fill
    const nitroRow = this.barRow('NITRO', 'nitro', '#9d4dff')
    this.nitroFill = nitroRow.fill
    this.energyRow = this.barRow('SHOCKWAVE', 'energy', '#ffb000').row
    this.energyFill = this.energyRow.querySelector('.fill') as HTMLElement
    bars.append(hpRow.row, nitroRow.row, this.energyRow)

    const speedo = el('div', 'speedo')
    speedo.append(el('div', 'val', '0'), el('div', 'unit', 'KM/H'))
    this.speedoVal = speedo.querySelector('.val') as HTMLElement

    const top = el('div', 'top-status')
    this.waveLabel = el('div', 'wave', 'WAVE 1')
    this.scoreLabel = el('div', 'score', 'KNOCKOUTS 0')
    top.append(this.waveLabel, this.scoreLabel)

    this.hud.append(bars, speedo, top)
    this.root.append(this.hud)

    // ---- Announcements ----
    this.announce = el('div', 'announce')
    this.root.append(this.announce)

    // ---- Menu ----
    this.menu = el('div', 'screen menu')
    const title = el('h1', 'title')
    title.innerHTML = 'NEON<span class="accent">RASH</span>'
    const sub = el('div', 'subtitle', '赛博暴力摩托 · CYBER ROAD COMBAT')
    const startBtn = el('button', 'btn', '启动引擎 · START')
    startBtn.type = 'button'
    const controls = el('div', 'controls')
    const rows: [string, string][] = [
      ['W / ↑', '加速 ACCEL'],
      ['S / ↓', '刹车 BRAKE'],
      ['A / D / ← / →', '转向 STEER'],
      ['SPACE', '链刃攻击 ATTACK'],
      ['SHIFT', '氮气加速 NITRO'],
      ['E', '震荡波 SHOCKWAVE'],
    ]
    for (const [k, v] of rows) {
      const r = el('div', 'ctrl')
      r.innerHTML = `<b>${k}</b>${v}`
      controls.append(r)
    }
    const hint = el('div', 'hint', '把对手撞出赛道 · 别被干掉')
    this.menu.append(title, sub, startBtn, controls, hint)
    this.root.append(this.menu)
    startBtn.addEventListener('click', () => this.onStart?.())

    // ---- Result ----
    this.result = el('div', 'screen')
    this.result.style.display = 'none'
    const resTitle = el('h1', 'title')
    resTitle.innerHTML = 'YOU<span class="accent">DIED</span>'
    resTitle.style.fontSize = 'clamp(40px,9vw,96px)'
    const stats = el('div', 'result-stats')
    const statWave = this.stat('WAVE', '1')
    const statScore = this.stat('K.O.', '0')
    const statBest = this.stat('BEST', '0')
    statBest.classList.add('best')
    stats.append(statWave, statScore, statBest)
    const restartBtn = el('button', 'btn danger', '再次出发 · RESTART')
    restartBtn.type = 'button'
    const menuBtn = el('button', 'btn', '返回菜单 · MENU')
    menuBtn.type = 'button'
    this.result.append(resTitle, stats, restartBtn, menuBtn)
    this.root.append(this.result)
    restartBtn.addEventListener('click', () => this.onRestart?.())
    menuBtn.addEventListener('click', () => this.onMenu?.())
    this.statWave = statWave
    this.statScore = statScore
    this.statBest = statBest

    // ---- Pause ----
    this.pause = el('div', 'screen')
    this.pause.style.display = 'none'
    const pauseTitle = el('h1', 'title', 'PAUSED')
    pauseTitle.style.fontSize = 'clamp(36px,8vw,80px)'
    const resumeBtn = el('button', 'btn', '继续 · RESUME')
    resumeBtn.type = 'button'
    this.pause.append(pauseTitle, resumeBtn)
    this.root.append(this.pause)
    resumeBtn.addEventListener('click', () => this.onResume?.())

    this.buildTouch(input)
  }

  private statWave!: HTMLElement
  private statScore!: HTMLElement
  private statBest!: HTMLElement

  onStart: (() => void) | null = null
  onRestart: (() => void) | null = null
  onMenu: (() => void) | null = null
  onResume: (() => void) | null = null

  private barRow(label: string, kind: string, color: string) {
    const row = el('div', 'bar-row')
    const lab = el('div', 'bar-label')
    lab.append(el('span', '', label))
    const bar = el('div', `bar ${kind}`)
    const fill = el('div', 'fill')
    fill.style.background = color
    bar.append(fill)
    row.append(lab, bar)
    return { row, fill }
  }

  private stat(label: string, value: string) {
    const s = el('div', 'stat')
    const b = el('b', '', value)
    const l = el('span', '', label)
    s.append(b, l)
    return s
  }

  private buildTouch(input: Input) {
    const pad = el('div', 'touchpad')
    const mk = (label: string, pos: Partial<CSSStyleDeclaration>, onDown: () => void, onUp?: () => void) => {
      const b = el('button', 'touch-btn', label)
      b.type = 'button'
      Object.assign(b.style, pos)
      const down = (e: Event) => {
        e.preventDefault()
        onDown()
      }
      const up = () => onUp?.()
      b.addEventListener('pointerdown', down)
      b.addEventListener('pointerup', up)
      b.addEventListener('pointerleave', up)
      b.addEventListener('pointercancel', up)
      pad.append(b)
      return b
    }

    const steerLeft = () => input.setVirtualSteer(input.steer - 1)
    const steerRight = () => input.setVirtualSteer(input.steer + 1)
    mk('◀', { left: '16px', bottom: '20px' }, steerLeft, () => input.setVirtualSteer(0))
    mk('▶', { left: '104px', bottom: '20px' }, steerRight, () => input.setVirtualSteer(0))
    mk('GO', { right: '112px', bottom: '20px' }, () => input.setVirtualThrottle(true), () => input.setVirtualThrottle(false))
    mk('⚡', { right: '112px', bottom: '106px' }, () => input.setVirtualNitro(true), () => input.setVirtualNitro(false))
    mk('⚔', { right: '16px', bottom: '20px' }, () => input.pressVirtual('attack'))
    mk('✹', { right: '16px', bottom: '106px' }, () => input.pressVirtual('shockwave'))
    this.root.append(pad)
  }

  showMenu() {
    this.menu.style.display = 'flex'
    this.result.style.display = 'none'
    this.pause.style.display = 'none'
    this.hud.classList.add('hidden')
  }

  hideMenu() {
    this.menu.style.display = 'none'
  }

  showResult(wave: number, score: number, best: number) {
    this.statWave.textContent = String(wave)
    this.statScore.textContent = String(score)
    this.statBest.textContent = String(best)
    this.result.style.display = 'flex'
    this.hud.classList.add('hidden')
  }

  hideResult() {
    this.result.style.display = 'none'
  }

  showPause() {
    this.pause.style.display = 'flex'
  }

  hidePause() {
    this.pause.style.display = 'none'
  }

  showHUD() {
    this.hud.classList.remove('hidden')
  }

  setHUD(h: HUDState) {
    this.speedoVal.textContent = String(Math.round(h.speed))
    this.hpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, h.hp))})`
    this.nitroFill.style.transform = `scaleX(${Math.max(0, Math.min(1, h.nitro))})`
    this.energyFill.style.transform = `scaleX(${Math.max(0, Math.min(1, h.energy))})`
    this.waveLabel.textContent = `WAVE ${h.wave}`
    this.scoreLabel.textContent = `K.O. ${h.score}`
    this.energyRow.classList.toggle('ready', h.shockwaveReady)
  }

  flashDamage() {
    this.damage.style.transition = 'none'
    this.damage.style.opacity = '1'
    requestAnimationFrame(() => {
      this.damage.style.transition = 'opacity 320ms ease-out'
      this.damage.style.opacity = '0'
    })
  }

  showAnnounce(text: string, kind: 'cyan' | 'magenta' | 'red' = 'cyan', ms = 1600) {
    this.announce.textContent = text
    this.announce.className = `announce ${kind}`
    this.announce.classList.add('show')
    if (this.announceTimer) window.clearTimeout(this.announceTimer)
    this.announceTimer = window.setTimeout(() => this.announce.classList.remove('show'), ms)
  }
}
