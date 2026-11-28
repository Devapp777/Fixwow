export function Skeleton({ w = '100%', h = 16, r, style }) {
  return <span className="skeleton" style={{ display: 'block', width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
}

export function CardSkeleton() {
  return (
    <div className="pcard pcard--skeleton" aria-hidden="true">
      <Skeleton h={0} style={{ aspectRatio: '4 / 3', height: 'auto' }} r={0} />
      <div style={{ padding: 16, display: 'grid', gap: 10 }}>
        <Skeleton w="40%" h={12} />
        <Skeleton w="85%" h={18} />
        <Skeleton w="60%" h={12} />
        <Skeleton w="35%" h={22} />
      </div>
    </div>
  );
}
