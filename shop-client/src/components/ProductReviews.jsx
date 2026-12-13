import { useCallback, useState } from 'react';
import { errorMessage, getComments, getReviewReplies, postReview, postReviewReply, setReviewLike } from '../api';
import { useMessageHistory } from '../hooks/useMessageHistory';
import { messageDate } from '../messageDate';
import { formatRating, ratingCountLabel } from '../rating';
import Icon from './Icon';
import MessageComposer from './MessageComposer';
import { RatingInput, RatingStars } from './StarRating';


function HistoryStatus({ history, emptyLabel }) {
  if (history.error) return <div className="notice error" role="alert">{history.error}
    <button type="button" className="text-button" onClick={history.reload}>Повторить</button>
  </div>;
  if (!history.loaded) return <p className="muted" role="status">Загружаем…</p>;
  return history.entries.length ? null : <p className="muted">{emptyLabel}</p>;
}

function WriteAccess({ user, onAuth, action }) {
  return <button type="button" className="btn btn-secondary" onClick={onAuth}>
    {user ? 'Указать имя в профиле' : `Войти, чтобы ${action}`}
  </button>;
}

function ReviewForm({ productId, onPublish }) {
  const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;

    const { text } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      onPublish(await postReview(productId, { rating, text }));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form className="stack-form review-form" onSubmit={submit}>
    <h3>Оставить отзыв</h3>
    <RatingInput value={rating} onChange={setRating} disabled={busy} />
    <label>Ваш отзыв<textarea name="text" rows="4" maxLength="2000" readOnly={busy} required /></label>
    {error && <p className="notice error" role="alert">{error}</p>}
    <button type="submit" className="btn btn-primary" disabled={busy || rating === 0}>Опубликовать отзыв</button>
  </form>;
}

function LikeButton({ entry, productId, user, onAuth, update }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function like() {
    if (!user) { onAuth(); return; }
    if (busy) return;

    setBusy(true);
    setError('');
    try {
      update(entry.id, await setReviewLike(productId, entry.id, !entry.liked));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="review-action like-action" onClick={like}
      disabled={busy} aria-pressed={entry.liked} aria-label={entry.liked ? 'Убрать лайк' : 'Поставить лайк'}>
      <Icon name="heart" size={17} /> {entry.likeCount}
    </button>
    {error && <p className="error-text" role="alert">{error}</p>}
  </>;
}

function ReviewContent({ entry }) {
  return <>
    <div className="message-meta">
      <strong>{entry.authorName}</strong>
      <time dateTime={entry.createdAt}>{messageDate(entry.createdAt)}</time>
    </div>
    {entry.rating !== null && <RatingStars value={entry.rating} />}
    <p className="message-text">{entry.text}</p>
  </>;
}

function ReplyThread({ productId, entry, user, onAuth, onReply }) {
  const load = useCallback((before, signal) => getReviewReplies(productId, entry.id, before, signal), [productId, entry.id]);
  const history = useMessageHistory(load);

  return <div className="review-thread">
    <HistoryStatus history={history} emptyLabel="Ответов пока нет." />
    {history.nextBefore && <button className="btn btn-secondary" type="button" disabled={history.olderPending}
      onClick={history.loadOlder}>Предыдущие ответы</button>}
    {history.entries.map((reply) => <article className="review-reply" key={reply.id}>
      <ReviewContent entry={reply} />
      <div className="review-actions">
        <LikeButton entry={reply} productId={productId} user={user} onAuth={onAuth} update={history.update} />
      </div>
    </article>)}
    {user?.name
      ? <MessageComposer label="Напишите ответ" button="Ответить" onSend={async (text) => {
        history.add(await postReviewReply(productId, entry.id, text));
        onReply();
      }} />
      : <WriteAccess user={user} onAuth={onAuth} action="ответить" />}
  </div>;
}

function ReviewCard({ productId, entry, user, onAuth, update }) {
  const [expanded, setExpanded] = useState(false);

  return <article className="surface review-card">
    <ReviewContent entry={entry} />
    <div className="review-actions">
      <LikeButton entry={entry} productId={productId} user={user} onAuth={onAuth} update={update} />
      <button type="button" className="review-action" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Icon name="chat" size={17} /> {expanded ? 'Скрыть ответы' : entry.replyCount ? `Ответы · ${entry.replyCount}` : 'Ответить'}
      </button>
    </div>
    {expanded && <ReplyThread productId={productId} entry={entry} user={user} onAuth={onAuth}
      onReply={() => update(entry.id, { replyCount: entry.replyCount + 1 })} />}
  </article>;
}

export default function ProductReviews({ productId, user, onAuth }) {
  const load = useCallback((before, signal) => getComments(productId, before, signal), [productId]);
  const history = useMessageHistory(load);
  const [published, setPublished] = useState(false);
  const { average, ratingCount } = history.summary || {};

  return <section aria-labelledby="reviews-title">
    <div className="section-heading"><h2 id="reviews-title">Отзывы о товаре</h2></div>
    <div className="reviews-layout">
      <aside className="review-summary surface" aria-label="Рейтинг товара">
        {history.summary && <div className="review-overall">
          {ratingCount ? <>
            <strong>{formatRating(average)} <small>из 5</small></strong>
            <RatingStars value={Math.round(average)} />
            <p className="muted">{ratingCountLabel(ratingCount)}</p>
          </> : <p className="muted">У товара ещё нет оценок.</p>}
        </div>}
        {published || history.summary?.hasReview
          ? <p className="review-published" role="status"><Icon name="check" size={17} /> Ваш отзыв опубликован.</p>
          : user?.name
            ? history.loaded && <ReviewForm productId={productId} onPublish={(review) => {
              history.add(review);
              history.reload();
              setPublished(true);
            }} />
            : <WriteAccess user={user} onAuth={onAuth} action="оставить отзыв" />}
      </aside>
      <div className="review-list">
        <HistoryStatus history={history} emptyLabel="Отзывов пока нет." />
        {[...history.entries].reverse().map((entry) => <ReviewCard key={entry.id} productId={productId}
          entry={entry} user={user} onAuth={onAuth} update={history.update} />)}
        {history.nextBefore && <button className="btn btn-secondary older-reviews" type="button" disabled={history.olderPending}
          onClick={history.loadOlder}>Предыдущие отзывы</button>}
      </div>
    </div>
  </section>;
}
