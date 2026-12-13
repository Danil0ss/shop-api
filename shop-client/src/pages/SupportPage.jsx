import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { getSupportInbox, getSupportMessages, postSupportMessage } from '../api';
import { useMessageHistory } from '../hooks/useMessageHistory';
import { useRequest } from '../hooks/useRequest';
import { messageDate } from '../messageDate';
import Icon from '../components/Icon';
import MessageComposer from '../components/MessageComposer';

function SupportThread({ staff, customerId, title, user, revision, onAuth }) {
  const target = staff ? customerId : null;
  const load = useCallback((before, signal) => getSupportMessages(target, before, signal), [target]);
  const history = useMessageHistory(load, revision);
  const log = useRef(null);
  const scrollAnchor = useRef(null);
  const stickToBottom = useRef(true);
  const latestId = history.entries.at(-1)?.id;

  useLayoutEffect(() => {
    const element = log.current;
    if (scrollAnchor.current !== null) {
      element.scrollTop = element.scrollHeight - scrollAnchor.current;
      scrollAnchor.current = null;
    } else if (stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [latestId, history.entries.length]);

  async function loadPrevious() {
    const element = log.current;
    scrollAnchor.current = element.scrollHeight - element.scrollTop;
    if (!(await history.loadOlder())) scrollAnchor.current = null;
  }

  return <section className="support-thread surface" aria-labelledby="thread-title">
    <header className="thread-heading"><Icon name="chat" /><h2 id="thread-title">{title}</h2></header>
    <div className="support-log" ref={log} role="log" aria-label="История переписки" tabIndex={0}
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        stickToBottom.current = scrollHeight - scrollTop - clientHeight < 48;
      }}>
      {history.nextBefore && <button className="btn btn-secondary older-messages" type="button" disabled={history.olderPending}
        onClick={loadPrevious}>Предыдущие сообщения</button>}
      {history.error && <div className="notice error" role="alert">{history.error}
        <button type="button" className="text-button" onClick={history.reload}>Повторить</button>
      </div>}
      {!history.loaded && !history.error && <p className="muted" role="status">Загружаем переписку…</p>}
      {history.loaded && !history.entries.length && <p className="muted">Напишите нам, если у вас есть вопрос о товаре или заказе.</p>}
      {history.entries.map(({ id, authorId, authorName, text, createdAt }) =>
        <article className={`support-message ${authorId === user.id ? 'own' : ''}`} key={id}>
          <div className="message-meta">
            <strong>{authorName || 'Профиль недоступен'}</strong>
            <time dateTime={createdAt}>{messageDate(createdAt)}</time>
          </div>
          <p className="message-text">{text}</p>
        </article>
      )}
    </div>
    {user.name
      ? <MessageComposer label="Напишите сообщение" button="Отправить" onSend={async (text) => {
        const { data: message, cooldownSeconds } = await postSupportMessage(target, text);
        stickToBottom.current = true;
        history.add(message);
        return cooldownSeconds;
      }} />
      : <div className="support-name"><p>Укажите имя и фамилию для переписки.</p>
        <button type="button" className="btn btn-secondary" onClick={onAuth}>Открыть профиль</button></div>}
  </section>;
}

function SupportInbox({ user, revision, onAuth }) {
  const [opened, setOpened] = useState(null);
  const request = useRequest(getSupportInbox, revision);
  const conversations = request.data || [];
  const selected = conversations.find(({ customerId }) => customerId === opened?.customerId) ?? opened;

  return <div className="support-layout">
    <aside className="surface support-inbox" aria-label="Обращения покупателей">
      <h2>Обращения</h2>
      {!request.data && request.loading && <p className="muted" role="status">Загружаем диалоги…</p>}
      {request.error && <div className="notice error" role="alert">{request.error}
        <button type="button" className="text-button" onClick={request.reload}>Повторить</button>
      </div>}
      {request.data && !conversations.length && <p className="muted">Покупатели ещё не писали.</p>}
      <ul>
        {conversations.map((conversation) =>
          <li key={conversation.customerId}>
            <button type="button" className="inbox-button" aria-pressed={selected?.customerId === conversation.customerId}
              onClick={() => setOpened(conversation)}><strong>{conversation.customerName}</strong><span>{conversation.text}</span></button>
          </li>
        )}
      </ul>
    </aside>
    {selected
      ? <SupportThread key={selected.customerId} staff customerId={selected.customerId}
        title={selected.customerName} user={user} revision={revision} onAuth={onAuth} />
      : <div className="empty support-placeholder"><Icon name="chat" size={32} /><p>Выберите обращение из списка.</p></div>}
  </div>;
}

export default function SupportPage({ session, revision, onAuth }) {
  return <section className="subpage" aria-labelledby="support-title">
    <div className="section-heading"><div><h1 id="support-title">Поддержка</h1></div></div>
    {!session.ready ? <p className="empty" role="status">Проверяем сессию…</p>
      : !session.user ? <div className="empty">
        <p>Войдите в аккаунт, чтобы написать в поддержку.</p>
        <button type="button" className="btn btn-primary" onClick={onAuth}>Войти</button>
      </div>
      : session.user.role === 'admin'
        ? <SupportInbox user={session.user} revision={revision} onAuth={onAuth} />
        : <SupportThread title="Поддержка магазина" user={session.user} revision={revision} onAuth={onAuth} />}
  </section>;
}
