import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { FoundingCreatorBadge } from '@/components/founding-creator-badge'
import { MargoPortraitAvatar } from '@/components/margo-portrait-avatar'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 24

type FounderRow = {
  username: string
  display_name: string | null
  avatar_url: string | null
  founding_creator_since: string | null
}

function formatSince(iso: string | null): string {
  if (!iso) return 'Founding Creator'
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(iso))
  } catch {
    return 'Founding Creator'
  }
}

export default async function FoundingCreatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const sp = await searchParams
  const page = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const supabase = await createClient()
  const { data, count, error } = await supabase
    .from('profiles')
    .select('username, display_name, avatar_url, founding_creator_since', { count: 'exact' })
    .eq('is_founding_creator', true)
    .or('is_admin.is.null,is_admin.eq.false')
    .order('founding_creator_since', { ascending: true, nullsFirst: false })
    .order('username', { ascending: true })
    .range(from, to)

  const rows = (error ? [] : (data as FounderRow[] | null)) ?? []
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <main className="margo-founding-creators-page">
      <header className="margo-founding-creators-page__head">
        <h1 className="margo-founding-creators-page__title">Founding Creators</h1>
        <p className="margo-founding-creators-page__lede">
          Early voices who helped shape Margo. Thank you for building this with us.
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="margo-founding-creators-page__empty">Founding Creators will appear here soon.</p>
      ) : (
        <ul className="margo-founding-creators-grid">
          {rows.map((row) => {
            const display = (row.display_name || row.username || '').trim()
            const initial = (display || '?').charAt(0).toUpperCase()
            return (
              <li key={row.username}>
                <Link href={`/profile/${row.username}`} className="margo-founding-creators-card margo-mix-press">
                  <MargoPortraitAvatar
                    size="profile"
                    imageUrl={row.avatar_url}
                    fallbackInitial={initial}
                    fallbackSeed={row.username}
                    separationRingColor="var(--bg)"
                  />
                  <span className="margo-founding-creators-card__meta">
                    <span className="margo-founding-creators-card__name">{display}</span>
                    <span className="margo-founding-creators-card__handle">@{row.username}</span>
                    <FoundingCreatorBadge compact />
                    <span className="margo-founding-creators-card__since">Since {formatSince(row.founding_creator_since)}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <nav className="margo-founding-creators-page__pager" aria-label="Pagination">
          {page > 1 ? (
            <Link href={`/founding-creators?page=${page - 1}`} className="margo-founding-creators-page__pager-btn">
              Previous
            </Link>
          ) : (
            <span className="margo-founding-creators-page__pager-btn margo-founding-creators-page__pager-btn--disabled">
              Previous
            </span>
          )}
          <span className="margo-founding-creators-page__pager-meta">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={`/founding-creators?page=${page + 1}`} className="margo-founding-creators-page__pager-btn">
              Next
            </Link>
          ) : (
            <span className="margo-founding-creators-page__pager-btn margo-founding-creators-page__pager-btn--disabled">
              Next
            </span>
          )}
        </nav>
      ) : null}
    </main>
  )
}