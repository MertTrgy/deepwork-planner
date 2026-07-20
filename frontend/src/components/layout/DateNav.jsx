import './DateNav.css';

/**
 * DateNav — the page header with ‹ / › arrows around a serif title. Used by the
 * day / week / month views.
 *
 * Props: title, onPrev, onNext, nextDisabled, align 'left' | 'center'.
 */
export default function DateNav({ title, onPrev, onNext, nextDisabled = false, align = 'left' }) {
  return (
    <div className="dw-datenav-wrap">
      <div className={`dw-datenav dw-datenav--${align}`}>
        <button className="dw-arrow" onClick={onPrev} aria-label="Previous">‹</button>
        <h1 className="dw-datenav-title">{title}</h1>
        <button className="dw-arrow" onClick={onNext} disabled={nextDisabled} aria-label="Next">›</button>
      </div>
    </div>
  );
}
