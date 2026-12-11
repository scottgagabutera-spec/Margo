'use client'

import type { PromotePlatform } from '@/lib/promote/types'

/** Official-style brand marks for Promote rows (full color on dark plates). */
export function PromotePlatformBrandMark({
  platform,
  size = 22,
}: {
  platform: PromotePlatform
  size?: number
}) {
  switch (platform) {
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            fill="#FF0033"
            d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
          />
          <path fill="#fff" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            fill="#25F4EE"
            d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.41 4.41 0 0 1-2.63-.88z"
          />
          <path
            fill="#FE2C55"
            d="M16.6 5.82a4.28 4.28 0 0 0 1.06-2.82h-2.68v12.55a2.59 2.59 0 0 1-4.59 1.64 2.59 2.59 0 0 1 1.42-3.38v-2.05a5.9 5.9 0 0 0-1.33-.14c-3.14 0-5.69 2.55-5.69 5.69 0 2.66 1.83 4.89 4.3 5.47 3.52.77 6.9-1.55 6.9-4.97V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.41 4.41 0 0 1-1.56-.48z"
          />
        </svg>
      )
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <defs>
            <linearGradient id="promote-ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FD5949" />
              <stop offset="50%" stopColor="#D6249F" />
              <stop offset="100%" stopColor="#285AEB" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="20" height="20" rx="5" fill="url(#promote-ig-grad)" />
          <circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" strokeWidth="1.6" />
          <circle cx="17.3" cy="6.7" r="1.2" fill="#fff" />
        </svg>
      )
    case 'facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="10" fill="#1877F2" />
          <path
            fill="#fff"
            d="M13.5 8.5h2v-2.6c-.33-.05-1.46-.14-2.9-.14-2.87 0-4.85 1.75-4.85 5v2.7H5.5V19h2.25v-9.5h2.75V8.5z"
          />
        </svg>
      )
    case 'x':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            fill="#fff"
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z"
          />
        </svg>
      )
    default:
      return null
  }
}