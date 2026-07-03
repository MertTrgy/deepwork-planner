import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode,     setMode]     = useState('login');
  const [username, setUsername] = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, email, password);
      }
      navigate('/');
    } catch (err) {
      const d = err.response?.data;
      setError(d ? Object.values(d).flat()[0] : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-brand">
          <div className="auth-dot" />
          DeepWork
        </div>
        <div className="auth-headline">
          Build your<br/>best work.
        </div>
        <p className="auth-copy">
          Track deep work sessions, measure your focus score,
          and understand your productivity patterns.
        </p>
        <div className="auth-features">
          <div className="auth-feat">◈ Pomodoro timer built in</div>
          <div className="auth-feat">◉ Daily focus score</div>
          <div className="auth-feat">◎ Weekly analytics</div>
          <div className="auth-feat">✦ AI daily brief</div>
        </div>
      </div>

      <div className="auth-right">
        <form className="auth-form" onSubmit={submit}>
          <h1 className="auth-form-title">
            {mode === 'login' ? 'Welcome back' : 'Create account'}
          </h1>
          {error && <div className="auth-error">{error}</div>}

          <div className="auth-field">
            <label>Username</label>
            <input
              type="text" value={username} required autoFocus
              onChange={(e) => setUsername(e.target.value)}
              placeholder="yourname"
            />
          </div>

          {mode === 'register' && (
            <div className="auth-field">
              <label>Email</label>
              <input
                type="email" value={email} required
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          )}

          <div className="auth-field">
            <label>Password</label>
            <input
              type="password" value={password} required minLength={8}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : '••••••••'}
            />
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Loading…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>

          <button
            type="button" className="auth-switch"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
          >
            {mode === 'login' ? "Don't have an account? Register" : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}