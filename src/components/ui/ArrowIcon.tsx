// The «→» / «←» of Figma's links and carousel buttons, drawn: the site's font subsets have no
// arrows (scripts/build-fonts.sh), and a fallback font drew them thin and long. Decoration only:
// the link or button names itself. 1em square, in the text's colour.

type ArrowIconProps = { direction?: 'left' | 'right'; className?: string }

export function ArrowIcon({ direction = 'right', className }: ArrowIconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={direction === 'left' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path
        d="M3.5 10h12.5M11 5l5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
