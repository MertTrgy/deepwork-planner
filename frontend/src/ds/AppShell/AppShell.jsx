import './AppShell.css';

/**
 * AppShell — the Layout/Nav shell. Replaces finance's top header
 * (`.dash-header` + `.dash-nav`) AND deepwork's sidebar (`.dw-sidebar`, which is
 * copy-pasted into 3 files). One component, two orientations.
 *
 * Props:
 *   orientation 'sidebar' | 'topbar'   (default 'sidebar')
 *   brand     node (logo)
 *   nav       node (use AppShell.NavItem for links)
 *   userMenu  node (right/bottom actions)
 *   aside     node (optional third column — e.g. deepwork's right panel)
 *   children  main content
 */
export default function AppShell({
  orientation = 'sidebar',
  brand,
  nav,
  userMenu,
  aside,
  className = '',
  children,
}) {
  if (orientation === 'topbar') {
    return (
      <div className={`ds-shell ds-shell--topbar ${className}`}>
        <header className="ds-shell__topbar">
          {brand && <div className="ds-shell__brand">{brand}</div>}
          {nav && <nav className="ds-shell__nav ds-shell__nav--h">{nav}</nav>}
          {userMenu && <div className="ds-shell__user">{userMenu}</div>}
        </header>
        <main className="ds-shell__main">{children}</main>
      </div>
    );
  }

  return (
    <div className={`ds-shell ds-shell--sidebar ${aside ? 'ds-shell--with-aside' : ''} ${className}`}>
      <aside className="ds-shell__sidebar">
        {brand && <div className="ds-shell__brand">{brand}</div>}
        {nav && <nav className="ds-shell__nav ds-shell__nav--v">{nav}</nav>}
        {userMenu && <div className="ds-shell__user ds-shell__user--bottom">{userMenu}</div>}
      </aside>
      <main className="ds-shell__main">{children}</main>
      {aside && <aside className="ds-shell__aside">{aside}</aside>}
    </div>
  );
}

AppShell.NavItem = function NavItem({ active = false, as: As = 'button', className = '', children, ...rest }) {
  return (
    <As
      className={`ds-nav-item ${active ? 'is-active' : ''} ${className}`}
      aria-current={active ? 'page' : undefined}
      {...rest}
    >
      {children}
    </As>
  );
};

AppShell.Brand = function Brand({ className = '', children, ...rest }) {
  return (
    <span className={`ds-brand ${className}`} {...rest}>
      <span className="ds-brand__dot" aria-hidden="true" />
      {children}
    </span>
  );
};
