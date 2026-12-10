/**
 * HUMAN API mark: three people, three overlapping circles.
 * Each circle is a person; the shared middle is the loop.
 */
export const LOGO_COLORS = ['#22c55e', '#fbbf24', '#818cf8'] as const

export function Logo({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <LogoShapes />
    </svg>
  )
}

/** Raw shapes in a 24x24 box, for embedding in other SVGs. */
export function LogoShapes() {
  return (
    <g className="logo-shapes">
      <circle cx="12" cy="8.4" r="6" fill={LOGO_COLORS[0]} />
      <circle cx="8.3" cy="14.8" r="6" fill={LOGO_COLORS[1]} />
      <circle cx="15.7" cy="14.8" r="6" fill={LOGO_COLORS[2]} />
    </g>
  )
}
