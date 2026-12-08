import { DEFAULT_ICON_COLOR, DEFAULT_ICON_SIZE, type MargoIconProps } from './icon-props'

const OUTLINE =
  'M12 20.25c-.41 0-.82-.12-1.17-.36C7.54 17.5 4 14.26 4 10.5 4 7.46 6.46 5 9.5 5c1.54 0 3.04.73 4 1.89C14.46 5.73 15.96 5 17.5 5 20.54 5 23 7.46 23 10.5c0 3.76-3.54 6.99-6.83 9.39-.35.24-.76.36-1.17.36z'

/** Outline heart — resonate idle */
export function HeartIcon({ size = DEFAULT_ICON_SIZE, color = DEFAULT_ICON_COLOR }: MargoIconProps) {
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
        d={OUTLINE}
        stroke={color}
        strokeWidth="1.35"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}