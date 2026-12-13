import { useEffect, useState } from 'react';
import { errorMessage } from '../api';
import Icon from '../components/Icon';
import { authLink } from '../navigation';

export default function AuthPage({ page, session, returnPath }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  const isRegistering = page === 'register';
  const { user, ready } = session;
  const title = user ? 'Аккаунт' : challenge ? 'Подтверждение почты' : isRegistering ? 'Регистрация' : 'Вход в аккаунт';
  const remaining = challenge ? Math.max(0, Math.ceil((challenge.canResendAt - clock) / 1000)) : 0;

  useEffect(() => {
    if (!remaining) return;
    const timeout = setTimeout(() => setClock(Date.now()), 1000);
    return () => clearTimeout(timeout);
  }, [remaining, clock]);

  async function perform(action, onSuccess) {
    setBusy(true);
    setError('');
    try {
      onSuccess(await action());
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  function showChallenge(data) {
    const now = Date.now();
    setClock(now);
    setChallenge({ ...data, canResendAt: now + data.resendAfter * 1000 });
  }

  function navigate(path) {
    window.location.hash = path;
  }

  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const resume = () => navigate(returnPath);
    if (user) return perform(() => session.saveName(fields.name), resume);
    if (challenge) return perform(() => session.confirmEmail(challenge.challengeId, fields.code), resume);
    return perform(() => session.requestCode(fields, isRegistering), showChallenge);
  }

  function editEmail() {
    setError('');
    setChallenge(null);
  }

  return <section className="auth-page surface" aria-labelledby="account-title">
    <div className="auth-art" aria-hidden="true" />
    <div className="auth-content">
      <a className="back-link" href={`#${returnPath}`}>← Вернуться</a>
      <h1 id="account-title">{ready ? title : 'Аккаунт'}</h1>
      {!ready ? <p className="muted" role="status">Проверяем сессию…</p> :
        <form className="stack-form" key={challenge?.challengeId || 'credentials'} onSubmit={submit}>
          {user && <p className="auth-email">{user.email} · {user.role === 'admin' ? 'Администратор' : 'Покупатель'}</p>}
          {(user || (isRegistering && !challenge)) && <label>Имя и фамилия
            <input name="name" autoComplete="name" defaultValue={user?.name || ''} minLength="2" maxLength="100" required />
          </label>}
          {!user && !challenge && <>
            <label>Email<input type="email" name="email" autoComplete="email" maxLength="254" required /></label>
            <label>Пароль<input type="password" name="password" minLength={isRegistering ? 8 : undefined}
              maxLength="72" autoComplete={isRegistering ? 'new-password' : 'current-password'} required /></label>
          </>}
          {!user && challenge && <>
            <p className="muted auth-email">Отправили шестизначный код на <strong>{challenge.email}</strong>. Код действует 10 минут.</p>
            <label>Код из письма
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" required />
            </label>
          </>}
          {error && <p className="notice error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Подождите…' : user ? 'Сохранить имя' : challenge ? 'Подтвердить код' : 'Получить код'}
            {!busy && <Icon name="arrow" size={17} />}
          </button>
          {user
            ? <button type="button" className="btn btn-secondary" disabled={busy}
              onClick={() => perform(session.signOut, () => navigate('/catalog'))}>Выйти</button>
            : challenge
              ? <div className="auth-alternative auth-code-actions">
                <button type="button" className="text-button" disabled={busy || remaining > 0}
                  onClick={() => perform(() => session.resendCode(challenge.challengeId), showChallenge)}>
                  {remaining ? `Новый код через ${remaining} с` : 'Отправить код ещё раз'}
                </button>
                <button type="button" className="text-button" disabled={busy} onClick={editEmail}>Изменить email</button>
              </div>
              : <footer className="auth-alternative">
                <span>{isRegistering ? 'Уже есть аккаунт?' : 'Впервые в VOLT?'}</span>
                <a className="text-button" href={authLink(isRegistering ? 'login' : 'register', returnPath)}>
                  {isRegistering ? 'Войти' : 'Зарегистрироваться'}
                </a>
              </footer>}
        </form>}
    </div>
  </section>;
}
