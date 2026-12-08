export default function FoundingCreatorsLoading() {
  return (
    <main className="margo-founding-creators-page">
      <header className="margo-founding-creators-page__head">
        <div className="margo-founding-creators-skeleton margo-founding-creators-skeleton--title" />
        <div className="margo-founding-creators-skeleton margo-founding-creators-skeleton--lede" />
      </header>
      <ul className="margo-founding-creators-grid" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i} className="margo-founding-creators-card margo-founding-creators-card--skeleton">
            <div className="margo-founding-creators-skeleton margo-founding-creators-skeleton--avatar" />
            <div className="margo-founding-creators-skeleton margo-founding-creators-skeleton--line" />
            <div className="margo-founding-creators-skeleton margo-founding-creators-skeleton--line short" />
          </li>
        ))}
      </ul>
    </main>
  )
}