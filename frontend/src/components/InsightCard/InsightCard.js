import { useEffect, useState } from 'react';
import api from '../../services/api';
import './InsightCard.css';

// Remember dismissal for the current day so the card doesn't reappear until a
// fresh insight exists tomorrow.
const DISMISS_KEY = 'ai_insight_dismissed';
const todayStr = () => new Date().toISOString().split('T')[0];

export default function InsightCard() {
  const [insight, setInsight]     = useState(null);
  const [status, setStatus]       = useState('loading'); // loading | ready | error | hidden
  const [refreshing, setRefreshing] = useState(false);

  const dismissedToday = () => {
    try { return localStorage.getItem(DISMISS_KEY) === todayStr(); }
    catch { return false; }
  };

  const load = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      const { data } = await api.get('/ai/insight/', refresh ? { params: { refresh: 1 } } : undefined);
      setInsight(data);
      setStatus('ready');
    } catch {
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (dismissedToday()) { setStatus('hidden'); return; }
    load(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, todayStr()); } catch { /* ignore */ }
    setStatus('hidden');
  };

  if (status === 'hidden') return null;

  if (status === 'loading') {
    return (
      <div className="insight-card insight-loading">
        <span className="insight-spark" />
        <span className="insight-loading-text">Reading your last 7 days…</span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="insight-card insight-card-error">
        <span className="insight-label">Coach insight</span>
        <span className="insight-error-text">Couldn’t load an insight right now.</span>
        <button className="insight-retry" onClick={() => { setStatus('loading'); load(false); }}>
          Retry
        </button>
        <button className="insight-x" onClick={dismiss} aria-label="Dismiss">✕</button>
      </div>
    );
  }

  return (
    <div className="insight-card">
      <div className="insight-head">
        <span className="insight-label"><span className="insight-spark" /> Coach insight</span>
        <div className="insight-actions">
          <button
            className="insight-refresh"
            onClick={() => load(true)}
            disabled={refreshing}
            title="Refresh insight"
          >
            {refreshing ? '…' : '↻'}
          </button>
          <button className="insight-x" onClick={dismiss} aria-label="Dismiss">✕</button>
        </div>
      </div>
      <p className="insight-text">{insight?.insight}</p>
    </div>
  );
}
