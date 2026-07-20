import { useCallback, useRef, useState } from 'react';

// Mirror the base URL resolution in services/api.js so the SSE endpoint lines
// up with the rest of the app (fetch is used here because axios can't stream).
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8001/api';

// Friendly labels for the tool-activity indicators. The backend tool names come
// from api/ai/tools.py; anything unmapped falls back to a de-underscored name.
const TOOL_LABELS = {
  daily_summary:       'session stats',
  weekly_stats:        'weekly stats',
  list_tasks:          'your tasks',
  list_focus_sessions: 'focus sessions',
  habit_status:        'habits',
  productivity_trend:  'focus trend',
};

export const toolLabel = (name) =>
  TOOL_LABELS[name] || String(name || 'data').replace(/_/g, ' ');

async function refreshAccessToken() {
  const refresh = localStorage.getItem('refresh');
  if (!refresh) return null;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.access) {
      localStorage.setItem('access', data.access);
      if (data.refresh) localStorage.setItem('refresh', data.refresh);
      return data.access;
    }
  } catch {
    /* fall through */
  }
  return null;
}

/**
 * useChatStream — manages the conversation and consumes the SSE stream.
 *
 * Returns:
 *   messages  [{ role, content, tools:[{name, status}], error }]
 *   status    'idle' | 'streaming' | 'error'
 *   error     string | null
 *   send(text), retry(), stop(), reset()
 */
export function useChatStream() {
  const [messages, setMessages] = useState([]);
  const [status, setStatus]     = useState('idle');
  const [error, setError]       = useState(null);

  const abortRef = useRef(null);

  // Update the trailing assistant message immutably.
  const patchAssistant = useCallback((fn) => {
    setMessages((prev) => {
      const next = prev.slice();
      for (let i = next.length - 1; i >= 0; i--) {
        if (next[i].role === 'assistant') {
          next[i] = fn({ ...next[i] });
          break;
        }
      }
      return next;
    });
  }, []);

  const applyEvent = useCallback((evt) => {
    switch (evt.type) {
      case 'text':
        patchAssistant((m) => ({ ...m, content: m.content + (evt.text || '') }));
        break;
      case 'tool_call':
        patchAssistant((m) => ({
          ...m,
          tools: [...m.tools, { name: evt.name, status: 'running' }],
        }));
        break;
      case 'tool_result':
        patchAssistant((m) => {
          const tools = m.tools.slice();
          // resolve the most recent running call with this name
          for (let i = tools.length - 1; i >= 0; i--) {
            if (tools[i].name === evt.name && tools[i].status === 'running') {
              tools[i] = { ...tools[i], status: evt.ok ? 'done' : 'failed' };
              break;
            }
          }
          return { ...m, tools };
        });
        break;
      case 'error':
        patchAssistant((m) => ({ ...m, error: evt.message || 'Something went wrong' }));
        setError(evt.message || 'Something went wrong');
        break;
      default:
        break; // 'done' and anything unknown: ignore
    }
  }, [patchAssistant]);

  // POST the history and pump the SSE body. `history` is [{role, content}].
  const runStream = useCallback(async (history) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('streaming');
    setError(null);

    const doFetch = (token) => fetch(`${BASE_URL}/ai/chat/`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ messages: history }),
    });

    try {
      let token = localStorage.getItem('access');
      if (!token) throw new Error('You need to be signed in to chat.');

      let res = await doFetch(token);

      // One transparent refresh-and-retry on 401, matching services/api.js.
      if (res.status === 401) {
        const fresh = await refreshAccessToken();
        if (!fresh) throw new Error('Your session expired. Please sign in again.');
        res = await doFetch(fresh);
      }

      if (!res.ok || !res.body) {
        let msg = `Request failed (${res.status})`;
        try {
          const data = await res.json();
          if (data?.error) msg = data.error;
        } catch { /* keep default */ }
        throw new Error(msg);
      }

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let sawError = false;

      // SSE frames are separated by a blank line.
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sep;
        while ((sep = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, sep);
          buffer = buffer.slice(sep + 2);

          const line = frame.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') { buffer = ''; break; }

          try {
            const evt = JSON.parse(payload);
            if (evt.type === 'error') sawError = true;
            applyEvent(evt);
          } catch {
            /* ignore malformed frame */
          }
        }
      }

      setStatus(sawError ? 'error' : 'idle');
    } catch (err) {
      if (err.name === 'AbortError') {
        setStatus('idle');
        return;
      }
      const msg = err.message || 'Connection lost';
      patchAssistant((m) => ({ ...m, error: m.error || msg }));
      setError(msg);
      setStatus('error');
    } finally {
      abortRef.current = null;
    }
  }, [applyEvent, patchAssistant]);

  const startTurn = useCallback((history) => {
    // history is the full [{role, content}] to send; append a blank assistant
    // bubble to stream into.
    setMessages([
      ...history,
      { role: 'assistant', content: '', tools: [], error: null },
    ]);
    runStream(history);
  }, [runStream]);

  const send = useCallback((text) => {
    const trimmed = (text || '').trim();
    if (!trimmed || status === 'streaming') return;
    const history = [
      ...messages.map(({ role, content }) => ({ role, content })),
      { role: 'user', content: trimmed },
    ];
    startTurn(history);
  }, [messages, status, startTurn]);

  const retry = useCallback(() => {
    if (status === 'streaming') return;
    // Drop trailing assistant turns back to the last user message, resend.
    let cut = messages.length;
    while (cut > 0 && messages[cut - 1].role === 'assistant') cut -= 1;
    if (cut === 0) return;
    const history = messages.slice(0, cut).map(({ role, content }) => ({ role, content }));
    startTurn(history);
  }, [messages, status, startTurn]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setStatus('idle');
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setStatus('idle');
  }, []);

  return { messages, status, error, send, retry, stop, reset };
}
