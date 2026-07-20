import { Component } from 'react';
import './ErrorBoundary.css';

/**
 * ErrorBoundary — the finance `.eb-*` boundary, generalised (deepwork had none).
 * Class component (the only way to catch render errors — works in 18 and 19).
 *
 * Props:
 *   fallback  node | ({ error, reset }) => node   — custom crash UI
 *   onError   (error, info) => void
 *   onReset   () => void
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (this.props.onError) this.props.onError(error, info);
    else console.error('ErrorBoundary caught:', error, info);
  }

  reset() {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const { fallback } = this.props;
    if (fallback) {
      return typeof fallback === 'function'
        ? fallback({ error: this.state.error, reset: this.reset })
        : fallback;
    }

    return (
      <div className="ds-eb">
        <div className="ds-eb__card">
          <div className="ds-eb__icon" aria-hidden="true">!</div>
          <h2 className="ds-eb__title">Something went wrong</h2>
          <p className="ds-eb__msg">
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <button className="ds-eb__btn" onClick={this.reset}>Try again</button>
        </div>
      </div>
    );
  }
}
