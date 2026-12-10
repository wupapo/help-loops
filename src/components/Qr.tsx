import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function joinUrl() {
  return `${window.location.origin}${window.location.pathname}`
}

export function Qr({ url, size = 220 }: { url: string; size?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(url, {
      margin: 1,
      width: size * 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0A0B0D', light: '#FFFFFF' },
    }).then(setSrc)
  }, [url, size])
  return (
    <div className="qr" style={{ width: size, height: size }}>
      {src && <img src={src} width={size} height={size} alt={`QR code to join: ${url}`} />}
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
