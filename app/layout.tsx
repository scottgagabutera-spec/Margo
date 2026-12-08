import { AdminTrigger } from '@/components/admin-trigger'
import { AudioEngineProvider } from '@/components/audio-engine-provider'
import { SupabaseAuthProvider } from '@/components/supabase-auth-provider'
import { WelcomeSeriesSync } from '@/components/welcome-series-sync'
import { IdentityProvider } from '@/hooks/useIdentity'
import { NotificationsProvider } from '@/hooks/useNotifications'
import { MessagingProvider } from '@/hooks/useMessaging'
import { MiniPlayer } from '@/components/mini-player'
import { MargoNav } from '@/components/margo-nav'
import { MargoRouteProgress } from '@/components/margo-route-progress'
import { MobileTabBar } from '@/components/mobile-tab-bar'
import { HubProvider } from '@/components/hub-menu'
import { NavBackProvider } from '@/components/nav-back'
import { ChromeModePublisher } from '@/components/chrome-mode'
import { MargoChromeInsetsPublisher } from '@/components/margo-chrome-insets-publisher'
import { MargoMobileChromeSurface } from '@/components/margo-mobile-chrome-surface'
import { MargoNavTiming } from '@/components/margo-nav-timing'
import { AuthReturnRestorer } from '@/components/auth-return-restorer'
import { AuthGateHost } from '@/components/auth-gate-host'
import { WelcomeOnboardingEnforcer } from '@/components/welcome-onboarding-enforcer'
import { ConsentFirstShell } from '@/components/consent-first-shell'
import { AdminConsumerGuard } from '@/components/admin-consumer-guard'
import { PostAuthMountGate } from '@/components/post-auth-mount-gate'
import { TabSwipeProvider } from '@/hooks/useTabSwipe'
import { Toaster } from '@/components/ui/sonner'
import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { Lora, Sora } from 'next/font/google'
import { GeistSans } from 'geist/font/sans'
import { PostHogProvider } from '@/components/analytics/posthog-provider'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { margoSchemaSameAs } from '@/lib/social-links'
import { MOBILE_CHROME_BOOT_SCRIPT } from '@/lib/mobile-chrome-boot-script'

const lora = Lora({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['400', '600', '700'],
  display: 'swap',
  variable: '--font-lora',
})

const sora = Sora({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-sora',
})

const BASE_URL = 'https://trymargo.com'

// viewport-fit=cover is required for env(safe-area-inset-*) to resolve to
// real values on iOS Safari. Without it, every safe-area-based padding
// in globals.css (--margo-safe-bottom and everything derived from it)
// silently evaluates to 0px on iPhone, even though it works fine on Android.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-visual',
}

const SITE_TITLE = 'Margo | Talk, Listen & Share Through Song Lyrics'
const SITE_DESCRIPTION =
  'Margo is where people communicate through song lyrics. Listen to lyric moments on Feed, explore songs and artists on Discover, and sing along in Karaoke — music as the language.'

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: SITE_TITLE,
    template: '%s | Margo',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'communicate through song lyrics',
    'lyric social platform',
    'share a lyric',
    'music social platform',
    'song lyrics app',
    'lyric feed',
    'discover lyrics',
    'karaoke lyrics',
    'trymargo',
    'lyric sharing',
  ],
  authors: [{ name: 'Margo', url: BASE_URL }],
  creator: 'Margo',
  publisher: 'Margo',
  category: 'music',
  applicationName: 'Margo',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: BASE_URL,
    siteName: 'Margo',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@OfficialUTM',
    creator: '@OfficialUTM',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
    shortcut: '/favicon.ico',
  },
  manifest: '/site.webmanifest',
  alternates: {
    canonical: BASE_URL,
  },
  verification: {
    google: '8iPBT1_sz-EEe6zsq2hK5LzhjEao5XW-cuf50dfhbxk',
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${lora.variable} ${sora.variable} ${GeistSans.variable}`}
      style={{ backgroundColor: '#07060A' }}
    >
      <head>
        <link rel="dns-prefetch" href="https://audio.trymargo.com" />
        <link rel="preconnect" href="https://audio.trymargo.com" crossOrigin="anonymous" />
        {/* Structured Data — WebApplication */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'Margo',
              url: 'https://trymargo.com',
              description: SITE_DESCRIPTION,
              applicationCategory: 'MusicApplication',
              operatingSystem: 'Web, iOS, Android',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              creator: {
                '@type': 'Organization',
                name: 'Margo',
                url: 'https://trymargo.com',
                logo: 'https://trymargo.com/icon.svg',
                sameAs: margoSchemaSameAs(),
              },
            }),
          }}
        />
        <script
          dangerouslySetInnerHTML={{ __html: MOBILE_CHROME_BOOT_SCRIPT }}
        />
      </head>
      <body
        className="antialiased min-h-screen"
        style={{
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          color: '#F4F1ED',
          backgroundColor: '#07060A',
        }}
      >
        <div
          className="fixed inset-0 pointer-events-none z-50 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          }}
        />
        <PostHogProvider>
        <SupabaseAuthProvider>
          <WelcomeSeriesSync />
          <IdentityProvider>
            <AudioEngineProvider>
              <NotificationsProvider>
                <MessagingProvider>
                  <HubProvider>
                  <NavBackProvider>
                  <ChromeModePublisher />
                  <MargoMobileChromeSurface />
                  <MargoChromeInsetsPublisher />
                  <MargoNavTiming />
                  <Suspense fallback={null}>
                    <AuthReturnRestorer />
                    <WelcomeOnboardingEnforcer />
                  </Suspense>
                  <Suspense fallback={null}>
                    <ConsentFirstShell>
                      <TabSwipeProvider
                        chrome={
                          <>
                            <MargoRouteProgress />
                            <MargoNav />
                            <MobileTabBar />
                          </>
                        }
                      >
                        <PostAuthMountGate>{children}</PostAuthMountGate>
                      </TabSwipeProvider>
                    </ConsentFirstShell>
                  </Suspense>
                  <AuthGateHost />
                  <AdminConsumerGuard />
                  </NavBackProvider>
                  </HubProvider>
                </MessagingProvider>
              </NotificationsProvider>
            </AudioEngineProvider>
          </IdentityProvider>
        </SupabaseAuthProvider>
        </PostHogProvider>
        <Toaster
          theme="dark"
          position="top-center"
          offset={72}
          visibleToasts={2}
          duration={2800}
          toastOptions={{
            style: {
              fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
              fontSize: '14px',
              fontWeight: 500,
              letterSpacing: '0.01em',
              background: 'var(--surface)',
              color: 'var(--text)',
              border: '1px solid var(--gold-border)',
              borderRadius: '12px',
              boxShadow: '0 10px 28px rgba(0,0,0,0.4)',
              padding: '10px 16px',
            },
            classNames: {
              error: 'margo-toast-error',
            },
          }}
        />
        <AdminTrigger />
        <Suspense fallback={null}>
          <MiniPlayer />
        </Suspense>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}