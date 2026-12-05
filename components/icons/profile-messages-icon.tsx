import { DEFAULT_ICON_COLOR, DEFAULT_ICON_SIZE, type MargoIconProps } from './icon-props'

/** Profile action row — lyric-lines chat bubble (stroke 1.6). */
export function ProfileMessagesIcon({ size = DEFAULT_ICON_SIZE, color = DEFAULT_ICON_COLOR }: MargoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M5 7.5A3.5 3.5 0 018.5 4h7A3.5 3.5 0 0119 7.5v5a3.5 3.5 0 01-3.5 3.5H11l-3.6 3.2c-.5.4-1.4.1-1.4-.6V16A3.5 3.5 0 015 12.5z"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 8.5h6" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9 11.5h3.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}