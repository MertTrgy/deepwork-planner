import './Card.css';

/**
 * Card — the shared surface, replacing `.dash-card`, `.pf-card`, `.ws-card`,
 * `.ins-card`, `.rec-card`, `.score-widget`, etc.
 *
 * Props: padding 'sm' | 'md' | 'lg' (default 'md'), interactive (hover lift),
 *        as (default 'div').
 * Sub-parts: Card.Header, Card.Title, Card.Hint.
 */
export default function Card({
  padding = 'md',
  interactive = false,
  as: As = 'div',
  className = '',
  children,
  ...rest
}) {
  const cls = [
    'ds-card',
    `ds-card--pad-${padding}`,
    interactive && 'ds-card--interactive',
    className,
  ].filter(Boolean).join(' ');
  return <As className={cls} {...rest}>{children}</As>;
}

Card.Header = function CardHeader({ className = '', children, ...rest }) {
  return <div className={`ds-card__header ${className}`} {...rest}>{children}</div>;
};

Card.Title = function CardTitle({ as: As = 'h3', className = '', children, ...rest }) {
  return <As className={`ds-card__title ${className}`} {...rest}>{children}</As>;
};

Card.Hint = function CardHint({ className = '', children, ...rest }) {
  return <span className={`ds-card__hint ${className}`} {...rest}>{children}</span>;
};
