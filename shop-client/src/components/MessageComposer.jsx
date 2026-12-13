import { useEffect, useState } from 'react';
import { errorMessage } from '../api';

export default function MessageComposer({ label, button, onSend, rows = 2 }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(null);

  useEffect(() => {
    if (!cooldown) return;
    const nextTick = Math.max(1, cooldown.until - Date.now() - (cooldown.seconds - 1) * 1000);
    const timeout = setTimeout(() => {
      const seconds = Math.ceil((cooldown.until - Date.now()) / 1000);
      setCooldown(seconds > 0 ? { until: cooldown.until, seconds } : null);
    }, nextTick);
    return () => clearTimeout(timeout);
  }, [cooldown]);

  function startCooldown(value) {
    const seconds = Number(value);
    if (!Number.isSafeInteger(seconds) || seconds <= 0) return false;
    setCooldown({ until: Date.now() + seconds * 1000, seconds });
    return true;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || cooldown || !text.trim()) return;

    setBusy(true);
    setError('');
    try {
      startCooldown(await onSend(text.trim()));
      setText('');
    } catch (failure) {
      if (failure.response?.status !== 429 || !startCooldown(failure.response.headers?.['retry-after'])) {
        setError(errorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  return <form className="message-composer" onSubmit={submit}>
    {error && <p className="notice error" role="alert">{error}</p>}
    {cooldown && <p className="muted" role="status">Следующее сообщение через {cooldown.seconds} с.</p>}
    <div className="message-controls">
      <textarea aria-label={label} placeholder={label} rows={rows} maxLength="2000"
        value={text} onChange={(event) => setText(event.target.value)} readOnly={busy} required />
      <button type="submit" className="btn btn-primary" disabled={busy || Boolean(cooldown) || !text.trim()}>{button}</button>
    </div>
  </form>;
}
