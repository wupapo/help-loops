import { useMemo } from 'react'
import QRCode from 'qrcode'

export function joinUrl() {
  return `${window.location.origin}${window.location.pathname}`
}

/** True for cells inside one of the three 7x7 finder squares. */
function inFinder(r: number, c: number, n: number) {
  return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
}

/**
 * Branded QR: round data dots, rounded finder eyes in the accent colour,
 * and the HUMAN API mark in the middle. Level H keeps it scannable with the
 * centre covered.
 */
export function Qr({ url, size = 220 }: { url: string; size?: number }) {
  const qr = useMemo(() => QRCode.create(url, { errorCorrectionLevel: 'H' }), [url])
  const n = qr.modules.size
  const q = 2 // quiet zone, in modules
  const total = n + q * 2

  // Clear a centre square for the logo: about 22% of the code.
  const hole = Math.ceil(n * 0.22) | 1
  const h0 = Math.floor((n - hole) / 2)
  const inHole = (r: number, c: number) => r >= h0 - 1 && r < h0 + hole + 1 && c >= h0 - 1 && c < h0 + hole + 1

  const dots: string[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c) || inFinder(r, c, n) || inHole(r, c)) continue
      dots.push(`M${c + q + 0.5} ${r + q + 0.08}a.42 .42 0 1 1 0 .84a.42 .42 0 1 1 0-.84`)
    }
  }

  const eye = (r: number, c: number) => (
    <g key={`${r}-${c}`} transform={`translate(${c + q} ${r + q})`}>
      <rect x="0.5" y="0.5" width="6" height="6" rx="1.9" className="qr-eye-outer" />
      <rect x="2" y="2" width="3" height="3" rx="0.9" className="qr-eye-inner" />
    </g>
  )

  const lx = h0 + q
  return (
    <div className="qr" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${total} ${total}`} width={size} height={size} role="img" aria-label={`QR code to join: ${url}`}>
        <rect width={total} height={total} rx={total * 0.06} fill="#fff" />
        <path d={dots.join('')} className="qr-dots" />
        {eye(0, 0)}
        {eye(0, n - 7)}
        {eye(n - 7, 0)}
        <g transform={`translate(${lx} ${lx})`}>
          <rect width={hole} height={hole} rx={hole * 0.26} className="qr-logo-bg" />
          <g transform={`translate(${hole / 2} ${hole / 2}) scale(${hole / 24})`}>
            <path d="M0 -6.6 7.2 5.8H-7.2Z" fill="none" className="qr-logo-mark" strokeWidth="2.1" strokeLinejoin="round" />
            <circle cx="0" cy="-6.4" r="2.1" className="qr-logo-dot" />
            <circle cx="7" cy="5.8" r="2.1" className="qr-logo-dot" />
            <circle cx="-7" cy="5.8" r="2.1" className="qr-logo-dot" />
          </g>
        </g>
      </svg>
    </div>
  )
}

export async function shareInvite(text: string) {
  const url = joinUrl()
  if (navigator.share) {
    try {
      await navigator.share({ title: 'HUMAN API', text, url })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}
