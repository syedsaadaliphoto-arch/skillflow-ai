/**
 * Reusable shimmer skeletons. Used by Suspense fallbacks for lazy routes and by
 * data-fetch states in pages that aren't yet rendered.
 *
 * The shimmer is a CSS gradient on top of `.skel` (defined in index.css) so we
 * don't need a runtime animation library here.
 */

export function Bar({ width = '100%', height = 14, className = '' }: { width?: number | string; height?: number; className?: string }) {
  return (
    <span
      className={`skel inline-block rounded ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

export function Card({ className = '', children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`glass-card rounded-2xl p-5 ${className}`} aria-hidden="true">
      {children}
    </div>
  );
}

export function PageSkeleton({ variant = 'default' }: { variant?: 'default' | 'market' | 'admin' }) {
  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto" role="status" aria-busy="true" aria-label="Loading">
      <div className="mb-8">
        <Bar width={140} height={20} className="mb-3" />
        <Bar width="60%" height={28} className="mb-2" />
        <Bar width="80%" height={14} />
      </div>

      {variant === 'market' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i}>
                <Bar width={70} height={10} className="mb-3" />
                <Bar width={120} height={20} className="mb-2" />
                <Bar width={90} height={10} />
              </Card>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-6 mb-8">
            <Card>
              <Bar width="50%" height={14} className="mb-2" />
              <Bar width="80%" height={10} className="mb-4" />
              <Bar width="100%" height={220} />
            </Card>
            <Card>
              <Bar width="50%" height={14} className="mb-2" />
              <Bar width="80%" height={10} className="mb-4" />
              <Bar width="100%" height={220} />
            </Card>
          </div>
        </>
      )}

      {variant === 'admin' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i}>
                <Bar width={70} height={10} className="mb-3" />
                <Bar width={90} height={22} />
              </Card>
            ))}
          </div>
          <Card className="mb-6">
            <Bar width="40%" height={16} className="mb-2" />
            <Bar width="70%" height={10} className="mb-4" />
            <Bar width="100%" height={40} />
          </Card>
          <Card>
            <Bar width="40%" height={16} className="mb-2" />
            <Bar width="70%" height={10} className="mb-4" />
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <Bar key={i} width="100%" height={48} />
              ))}
            </div>
          </Card>
        </>
      )}

      {variant === 'default' && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Card key={i}>
              <Bar width={48} height={48} className="rounded-xl mb-3" />
              <Bar width="80%" height={16} className="mb-2" />
              <Bar width="100%" height={10} className="mb-1" />
              <Bar width="60%" height={10} />
            </Card>
          ))}
        </div>
      )}

      <span className="sr-only">Loading content…</span>
    </div>
  );
}
