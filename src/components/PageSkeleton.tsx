/** Mirrors the initial HTML shell so route loading has the same visual treatment. */
export default function PageSkeleton() {
  return (
    <div className="page-skeleton page-skeleton--route" role="status" aria-label="Loading page">
      <div aria-hidden="true">
        <div className="skeleton-announcement" />
        <div className="skeleton-nav"><b>JSAN</b><span className="skeleton-block" /><span className="skeleton-block" /></div>
        <div className="skeleton-hero">
          <div className="skeleton-copy">
            <div className="skeleton-block skeleton-eyebrow" />
            <div className="skeleton-block skeleton-title" />
            <div className="skeleton-block skeleton-title" />
            <div className="skeleton-block skeleton-title skeleton-short" />
            <div className="skeleton-description"><div className="skeleton-block" /><div className="skeleton-block" /><div className="skeleton-block skeleton-short" /></div>
            <div className="skeleton-actions"><div className="skeleton-block" /><div className="skeleton-block" /></div>
          </div>
          <div className="skeleton-block skeleton-visual" />
        </div>
        <div className="skeleton-band"><span className="skeleton-block" /><span className="skeleton-block" /><span className="skeleton-block" /></div>
      </div>
    </div>
  )
}
