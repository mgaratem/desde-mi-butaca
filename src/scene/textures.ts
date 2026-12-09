import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// Generador pseudoaleatorio con semilla, para que las texturas salgan iguales en cada carga.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function blobs(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], count: number, seed: number) {
  const rnd = random(seed)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.08 + rnd() * 0.35) * Math.max(w, h)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, colors[i % colors.length])
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.globalAlpha = 0.25 + rnd() * 0.35
    ctx.fillRect(0, 0, w, h)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function toTexture(canvas: HTMLCanvasElement, repeat = false) {
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Contenido de pantalla LED: nebulosa morada y azul con destellos. */
export function screenTexture(seed: number) {
  const w = 1024, h = 576
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#12051f'
  ctx.fillRect(0, 0, w, h)
  blobs(ctx, w, h, ['#6a2cff', '#1fa8ff', '#ff3d9a', '#8f5bff', '#35e0ff'], 26, seed)
  const rnd = random(seed * 7)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 140; i++) {
    const a = rnd() * Math.PI * 2, len = 40 + rnd() * 260
    const x = w / 2 + Math.cos(a) * rnd() * 60, y = h / 2 + Math.sin(a) * rnd() * 40
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(180,220,255,0.25)' : 'rgba(255,140,220,0.2)'
    ctx.lineWidth = 1 + rnd() * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, 120)
  g.addColorStop(0, 'rgba(255,255,255,0.9)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  return toTexture(c)
}

/** Faldón LED del escenario: remolinos naranjos, rosados y azules. */
export function skirtTexture() {
  const w = 1024, h = 256
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#1a0a2a'
  ctx.fillRect(0, 0, w, h)
  blobs(ctx, w, h, ['#ff7a2f', '#ff3d9a', '#1fa8ff', '#3b5bff', '#ffb347'], 40, 11)
  return toTexture(c, true)
}

/** Letrero verde de salida. */
export function exitSignTexture() {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#0b8f3a'
  ctx.fillRect(0, 0, 256, 96)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 44px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SALIDA', 128, 50)
  return toTexture(c)
}
