import { useEffect, useRef, useState } from 'react';
import Markdown from './Markdown';
import { useChatStream, toolLabel } from './useChatStream';
import './AIAssistant.css';

const STARTERS = [
  'How was my focus today?',
  'What should I work on next?',
  'Review my week',
];

// A subtle inline row of "using tool: …" indicators under an assistant turn.
function ToolActivity({ tools }) {
  if (!tools?.length) return null;
  return (
    <div className="ai-tools">
      {tools.map((t, i) => (
        <span key={i} className={`ai-tool ai-tool-${t.status}`}>
          <span className="ai-tool-dot" />
          {t.status === 'running' ? 'using' : t.status === 'failed' ? "couldn't read" : 'checked'}
          {' '}
          <span className="ai-tool-name">{toolLabel(t.name)}</span>
        </span>
      ))}
    </div>
  );
}

function Message({ msg, streaming, onRetry }) {
  if (msg.role === 'user') {
    return <div className="ai-msg ai-msg-user"><div className="ai-bubble">{msg.content}</div></div>;
  }

  const empty = !msg.content && !msg.tools.length && !msg.error;
  return (
    <div className="ai-msg ai-msg-assistant">
      <ToolActivity tools={msg.tools} />
      {msg.content && (
        <div className="ai-bubble ai-bubble-assistant">
          <Markdown text={msg.content} />
          {streaming && <span className="ai-caret" />}
        </div>
      )}
      {empty && streaming && (
        <div className="ai-bubble ai-bubble-assistant ai-thinking">
          <span className="ai-dot" /><span className="ai-dot" /><span className="ai-dot" />
        </div>
      )}
      {msg.error && (
        <div className="ai-error">
          <span>{msg.error}</span>
          <button className="ai-retry" onClick={onRetry}>Retry</button>
        </div>
      )}
    </div>
  );
}

export default function AIAssistant() {
  const [open, setOpen]   = useState(false);
  const [draft, setDraft] = useState('');
  const { messages, status, send, retry, stop, reset } = useChatStream();

  const scrollRef = useRef(null);
  const inputRef  = useRef(null);

  const streaming = status === 'streaming';
  const isEmpty   = messages.length === 0;

  // Keep the transcript pinned to the newest content as it streams.
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = (e) => {
    e?.preventDefault();
    if (!draft.trim() || streaming) return;
    send(draft);
    setDraft('');
  };

  const onStarter = (text) => {
    if (streaming) return;
    send(text);
  };

  if (!open) {
    return (
      <button className="ai-launcher" onClick={() => setOpen(true)} aria-label="Open coach">
        <span className="ai-launcher-dot" />
        Ask your coach
      </button>
    );
  }

  return (
    <div className="ai-panel" role="dialog" aria-label="AI coach">
      <header className="ai-head">
        <div className="ai-head-title">
          <span className="ai-head-dot" />
          Coach
        </div>
        <div className="ai-head-actions">
          {!isEmpty && (
            <button className="ai-head-btn" onClick={reset} disabled={streaming} title="New chat">
              New
            </button>
          )}
          <button className="ai-head-btn" onClick={() => setOpen(false)} title="Collapse" aria-label="Collapse">
            ▾
          </button>
        </div>
      </header>

      <div className="ai-body" ref={scrollRef}>
        {isEmpty ? (
          <div className="ai-empty">
            <div className="ai-empty-title">Your productivity coach</div>
            <div className="ai-empty-sub">
              Grounded in your real focus data. Ask about today, or try:
            </div>
            <div className="ai-chips">
              {STARTERS.map((s) => (
                <button key={s} className="ai-chip" onClick={() => onStarter(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <Message
              key={i}
              msg={m}
              streaming={streaming && i === messages.length - 1 && m.role === 'assistant'}
              onRetry={retry}
            />
          ))
        )}
      </div>

      <form className="ai-input-row" onSubmit={submit}>
        <input
          ref={inputRef}
          className="ai-input"
          placeholder="Ask about your focus…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={streaming}
        />
        {streaming ? (
          <button type="button" className="ai-send ai-stop" onClick={stop} title="Stop">■</button>
        ) : (
          <button type="submit" className="ai-send" disabled={!draft.trim()} title="Send">↑</button>
        )}
      </form>
    </div>
  );
}
