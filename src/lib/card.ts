import QRCode from 'qrcode'
import { LOGO_COLORS } from '../components/Logo'
import type { Skill } from './types'

type CardInput = {
  name: string
  give: Skill
  need: Skill
  giveIcon: string
  needIcon: string
  status: string
  url: string
}

const W = 1080
const H = 1350
const FONT = `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Pretendard', 'Apple SD Gothic Neo', 'Segoe UI', Roboto, sans-serif`

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

/** Story-sized PNG: who I am, what I give and need, where my loop stands. */
export async function makeCard(c: CardInput): Promise<Blob> {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!

  // Background with soft colour glows.
  g.fillStyle = '#f7f6f2'
  g.fillRect(0, 0, W, H)
  const glow = (x: number, y: number, r: number, col: string) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, col)
    gr.addColorStop(1, 'rgba(247,246,242,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
  }
  glow(120, 80, 700, 'rgba(34,197,94,0.22)')
  glow(1000, 200, 600, 'rgba(251,191,36,0.22)')
  glow(700, 1250, 700, 'rgba(129,140,248,0.18)')

  // Mark.
  const mark = (cx: number, cy: number, s: number) => {
    const pts = [
      [0, -4.27],
      [-3.7, 2.13],
      [3.7, 2.13],
    ]
    g.globalAlpha = 0.82
    pts.forEach(([dx, dy], i) => {
      g.fillStyle = LOGO_COLORS[i]
      g.beginPath()
      g.arc(cx + dx * s, cy + dy * s, 6 * s, 0, Math.PI * 2)
      g.fill()
    })
    g.globalAlpha = 1
  }
  mark(130, 140, 5)
  g.fillStyle = '#121418'
  g.font = `800 34px ui-monospace, 'SF Mono', Menlo, monospace`
  g.textBaseline = 'middle'
  g.fillText('H U M A N   A P I', 200, 140)

  // Name.
  g.textBaseline = 'alphabetic'
  g.font = `800 112px ${FONT}`
  let name = c.name.trim()
  while (g.measureText(name).width > W - 160 && name.length > 3) name = name.slice(0, -2)
  if (name !== c.name.trim()) name += '…'
  g.fillText(name, 80, 400)

  // Give / need tiles.
  const tile = (y: number, label: string, icon: string, value: string, bg: string, ink: string) => {
    g.fillStyle = bg
    roundRect(g, 80, y, W - 160, 200, 44)
    g.fill()
    g.fillStyle = ink
    g.font = `800 30px ${FONT}`
    g.fillText(label.toUpperCase(), 130, y + 70)
    g.fillStyle = '#121418'
    g.font = `800 72px ${FONT}`
    g.fillText(`${icon}  ${value}`, 130, y + 155)
  }
  tile(480, 'I can give', c.giveIcon, c.give, '#dcfce9', '#047857')
  tile(710, 'I need', c.needIcon, c.need, '#fef3c7', '#b45309')

  // Status line.
  g.fillStyle = '#5d636c'
  g.font = `600 40px ${FONT}`
  g.fillText(c.status, 80, 1010)

  // Footer with QR.
  g.fillStyle = '#121418'
  roundRect(g, 80, 1080, W - 160, 200, 44)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = `800 48px ${FONT}`
  g.fillText('Find your help loop', 130, 1165)
  g.fillStyle = '#9aa0a7'
  g.font = `500 30px ui-monospace, 'SF Mono', Menlo, monospace`
  g.fillText(c.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), 130, 1220)

  const qr = new Image()
  qr.src = await QRCode.toDataURL(c.url, { margin: 1, width: 300, errorCorrectionLevel: 'M' })
  await qr.decode()
  g.fillStyle = '#fff'
  roundRect(g, W - 80 - 185, 1095, 170, 170, 24)
  g.fill()
  g.drawImage(qr, W - 80 - 175, 1105, 150, 150)

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'))
}

/** Share a made card as an image where the phone allows it, otherwise download it. */
export async function shareCardBlob(
  blob: Blob,
  who: { give: Skill; need: Skill },
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], 'human-api-card.png', { type: 'image/png' })
  const url = `${window.location.origin}/`
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        text: `🔁 I give ${who.give}, I need ${who.need}. Find your help loop: ${url}`,
      })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'human-api-card.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return 'downloaded'
}

type LoopPerson = { name: string; give: Skill; need: Skill; color: string; icon: string }

/**
 * Loop poster: the three people around one ring, who gives what to whom.
 * `people` is in loop order: people[0] helps people[1], [1] helps [2], [2] helps [0].
 */
export async function makeLoopCard(c: { people: LoopPerson[]; done: boolean; inCount: number; url: string }): Promise<Blob> {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  g.fillStyle = '#f7f6f2'
  g.fillRect(0, 0, W, H)
  const glow = (x: number, y: number, r: number, col: string) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, col)
    gr.addColorStop(1, 'rgba(247,246,242,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
  }
  glow(540, 640, 620, c.done ? 'rgba(16,185,129,0.28)' : 'rgba(16,185,129,0.16)')
  glow(1000, 120, 500, 'rgba(251,191,36,0.2)')
  glow(80, 1250, 560, 'rgba(129,140,248,0.18)')

  // Header.
  g.fillStyle = '#121418'
  g.textBaseline = 'middle'
  g.font = `800 34px ui-monospace, 'SF Mono', Menlo, monospace`
  g.fillText('H U M A N   A P I', 80, 110)
  g.textBaseline = 'alphabetic'
  g.font = `850 88px ${FONT}`
  g.fillText(c.done ? 'We closed a loop.' : 'We’re a loop.', 80, 220)
  g.fillStyle = '#5d636c'
  g.font = `600 36px ${FONT}`
  g.fillText('Everyone gives. Everyone gets.', 80, 278)

  // Ring.
  const cx = 540
  const cy = 770
  const R = 255
  const pos = [-90, 30, 150].map((a) => ({ x: cx + R * Math.cos((a * Math.PI) / 180), y: cy + R * Math.sin((a * Math.PI) / 180), a }))
  g.lineWidth = 10
  g.strokeStyle = c.done ? '#10b981' : 'rgba(16,185,129,0.55)'
  g.setLineDash(c.done ? [] : [26, 16])
  g.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const a0 = ((pos[i].a + 22) * Math.PI) / 180
    const a1 = ((pos[i].a + 120 - 22) * Math.PI) / 180
    g.beginPath()
    g.arc(cx, cy, R, a0, a1)
    g.stroke()
    // Arrow head at the end of the arc.
    const ex = cx + R * Math.cos(a1)
    const ey = cy + R * Math.sin(a1)
    const t = a1 + Math.PI / 2
    g.setLineDash([])
    g.fillStyle = '#10b981'
    g.beginPath()
    g.moveTo(ex + Math.cos(t) * 30, ey + Math.sin(t) * 30)
    g.lineTo(ex + Math.cos(t + 2.5) * 24, ey + Math.sin(t + 2.5) * 24)
    g.lineTo(ex + Math.cos(t - 2.5) * 24, ey + Math.sin(t - 2.5) * 24)
    g.closePath()
    g.fill()
    g.setLineDash(c.done ? [] : [26, 16])
  }
  g.setLineDash([])

  // Skill pills on each arc: what the giver gives.
  for (let i = 0; i < 3; i++) {
    const mid = ((pos[i].a + 60) * Math.PI) / 180
    const mx = cx + (R + 6) * Math.cos(mid)
    const my = cy + (R + 6) * Math.sin(mid)
    const p = c.people[i]
    g.font = `800 34px ${FONT}`
    const label = `${p.icon} ${p.give}`
    const w = g.measureText(label).width + 52
    g.fillStyle = '#ffffff'
    g.shadowColor = 'rgba(17,20,24,0.18)'
    g.shadowBlur = 24
    g.shadowOffsetY = 8
    roundRect(g, mx - w / 2, my - 36, w, 72, 36)
    g.fill()
    g.shadowColor = 'transparent'
    g.fillStyle = '#047857'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(label, mx, my + 2)
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
  }

  // People.
  pos.forEach((q, i) => {
    const p = c.people[i]
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(q.x, q.y, 98, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = p.color
    g.beginPath()
    g.arc(q.x, q.y, 84, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.font = `850 80px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(p.name.trim().charAt(0).toUpperCase(), q.x, q.y + 4)
    g.fillStyle = '#121418'
    g.font = `800 40px ${FONT}`
    let n = p.name.trim()
    while (g.measureText(n).width > 300 && n.length > 3) n = n.slice(0, -2)
    if (n !== p.name.trim()) n += '…'
    const ly = i === 0 ? q.y - 122 : q.y + 140
    g.fillText(n, q.x, ly)
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
  })

  // Centre status.
  g.textAlign = 'center'
  g.fillStyle = c.done ? '#047857' : '#121418'
  g.font = `850 56px ${FONT}`
  g.fillText(c.done ? 'Loop complete' : `${c.inCount} of 3 in`, cx, cy + 10)
  g.fillStyle = '#5d636c'
  g.font = `600 30px ${FONT}`
  g.fillText(c.done ? 'all three said yes' : 'forming now', cx, cy + 56)
  g.textAlign = 'left'

  // Footer.
  g.fillStyle = '#121418'
  roundRect(g, 80, 1110, W - 160, 180, 44)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = `800 46px ${FONT}`
  g.fillText('Find your own loop', 130, 1190)
  g.fillStyle = '#9aa0a7'
  g.font = `500 30px ui-monospace, 'SF Mono', Menlo, monospace`
  g.fillText(c.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), 130, 1242)
  const qr = new Image()
  qr.src = await QRCode.toDataURL(c.url, { margin: 1, width: 300, errorCorrectionLevel: 'M' })
  await qr.decode()
  g.fillStyle = '#fff'
  roundRect(g, W - 80 - 175, 1120, 160, 160, 22)
  g.fill()
  g.drawImage(qr, W - 80 - 167, 1128, 144, 144)

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'))
}

export async function shareBlob(blob: Blob, filename: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return 'downloaded'
}
