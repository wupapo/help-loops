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
