import { DEFAULT_ICON_COLOR, DEFAULT_ICON_SIZE, type MargoIconProps } from './icon-props'

/** Studio — sliders on a track (not Compose pen). */
export function StudioIcon({ size = DEFAULT_ICON_SIZE, color = DEFAULT_ICON_COLOR }: MargoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path d="M4 8h16M4 16h10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9" cy="8" r="2" stroke={color} strokeWidth="1.6" />
      <circle cx="17" cy="16" r="2" stroke={color} strokeWidth="1.6" />
    </svg>
  )
}