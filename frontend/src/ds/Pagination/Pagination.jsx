import './Pagination.css';

/**
 * Pagination — the finance `.pg-*` control, generalised.
 *
 * Props: page (1-based), pageCount, total, onPageChange(nextPage),
 *        itemLabel (for the count line, default 'item').
 */
export default function Pagination({ page, pageCount, total, onPageChange, itemLabel = 'item' }) {
  if (!pageCount || pageCount <= 1) return null;

  const delta = 2;
  const window = [];
  for (let i = Math.max(1, page - delta); i <= Math.min(pageCount, page + delta); i++) window.push(i);
  const showFirst = window[0] > 1;
  const showLast = window[window.length - 1] < pageCount;

  const go = (p) => { if (p >= 1 && p <= pageCount && p !== page) onPageChange?.(p); };

  return (
    <div className="ds-pg">
      {total != null && (
        <span className="ds-pg__count">{total} {itemLabel}{total === 1 ? '' : 's'}</span>
      )}
      <div className="ds-pg__controls">
        <button className="ds-pg__btn" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page">‹</button>

        {showFirst && (
          <>
            <button className="ds-pg__btn" onClick={() => go(1)}>1</button>
            {window[0] > 2 && <span className="ds-pg__ellipsis">…</span>}
          </>
        )}

        {window.map((p) => (
          <button
            key={p}
            className={`ds-pg__btn ${p === page ? 'is-active' : ''}`}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => go(p)}
          >
            {p}
          </button>
        ))}

        {showLast && (
          <>
            {window[window.length - 1] < pageCount - 1 && <span className="ds-pg__ellipsis">…</span>}
            <button className="ds-pg__btn" onClick={() => go(pageCount)}>{pageCount}</button>
          </>
        )}

        <button className="ds-pg__btn" onClick={() => go(page + 1)} disabled={page >= pageCount} aria-label="Next page">›</button>
      </div>
    </div>
  );
}
