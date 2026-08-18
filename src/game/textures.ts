import * as THREE from 'three'

// Procedural canvas textures so the whole game ships with zero external art.

function canvas(size: number, setup: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  setup(ctx, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Synthwave ground grid. */
export function makeGridTexture(): THREE.CanvasTexture {
  const tex = canvas(512, (ctx, s) => {
    ctx.fillStyle = '#05060f'
    ctx.fillRect(0, 0, s, s)
    const cell = 64
    ctx.strokeStyle = 'rgba(255,47,214,0.85)'
    ctx.lineWidth = 2
    for (let i = 0; i <= s; i += cell) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, s)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(s, i)
      ctx.stroke()
    }
    // a few brighter cyan cross lines for depth
    ctx.strokeStyle = 'rgba(0,240,255,0.35)'
    ctx.lineWidth = 1
    for (let i = 0; i <= s; i += cell * 4) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, s)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(s, i)
      ctx.stroke()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Asphalt road with neon edge + dashed center lanes. Tiles along Z. */
export function makeRoadTexture(): THREE.CanvasTexture {
  const tex = canvas(256, (ctx, s) => {
    ctx.fillStyle = '#0a0f1e'
    ctx.fillRect(0, 0, s, s)
    // subtle noise speckle
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(120,150,200,${0.02 + Math.random() * 0.05})`
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2)
    }
    // neon edges (top + bottom of tile = left/right road edges)
    ctx.fillStyle = '#00f0ff'
    ctx.shadowColor = '#00f0ff'
    ctx.shadowBlur = 10
    ctx.fillRect(0, 0, s, 6)
    ctx.fillRect(0, s - 6, s, 6)
    ctx.shadowBlur = 0
    // dashed center lines (two dashes per tile)
    ctx.fillStyle = 'rgba(160,230,255,0.75)'
    ctx.fillRect(s / 2 - 2, 0, 4, s * 0.34)
    ctx.fillRect(s / 2 - 2, s * 0.55, 4, s * 0.34)
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Building window grid (emissive). */
export function makeWindowTexture(hue: string, lit: number): THREE.CanvasTexture {
  return canvas(128, (ctx, s) => {
    ctx.fillStyle = '#0b0e1c'
    ctx.fillRect(0, 0, s, s)
    const cols = 8
    const rows = 16
    const w = s / cols
    const h = s / rows
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (Math.random() < lit) {
          const a = 0.4 + Math.random() * 0.6
          ctx.fillStyle = hue
          ctx.globalAlpha = a
          ctx.fillRect(x * w + 2, y * h + 2, w - 4, h - 4)
        }
      }
    }
    ctx.globalAlpha = 1
  })
}

/** Retro sun with horizontal scan stripes. */
export function makeSunTexture(): THREE.CanvasTexture {
  const tex = canvas(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s)
    g.addColorStop(0, '#ffd76e')
    g.addColorStop(0.45, '#ff9e2f')
    g.addColorStop(1, '#ff2fd6')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s, s)
    // horizontal gaps that grow toward the bottom (classic synth sun)
    ctx.globalCompositeOperation = 'destination-out'
    let y = s * 0.5
    let gap = 4
    while (y < s) {
      ctx.fillRect(0, y, s, gap)
      y += gap * 3
      gap += 2
    }
    ctx.globalCompositeOperation = 'source-over'
  })
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Soft radial glow sprite (white, tinted at use time). */
export function makeGlowTexture(): THREE.CanvasTexture {
  const tex = canvas(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.6)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s, s)
  })
  return tex
}
