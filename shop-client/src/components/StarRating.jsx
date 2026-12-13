import Icon from './Icon';

const scores = [1, 2, 3, 4, 5];

export function RatingStars({ value }) {
  return <span className="rating-stars" role="img" aria-label={`Оценка ${value} из 5`}>
    {scores.map((score) => <span className={score <= value ? 'star-filled' : ''} key={score}><Icon name="star" size={17} /></span>)}
  </span>;
}

export function RatingInput({ value, onChange, disabled }) {
  return <fieldset className="rating-input" disabled={disabled}>
    <legend>Ваша оценка</legend>
    <div className="rating-stars">
      {scores.map((score) => <label key={score} className={score <= value ? 'star-filled' : ''} title={`${score} из 5`}>
        <input type="radio" className="visually-hidden" name="rating" value={score}
          aria-label={`${score} из 5`} checked={score === value} onChange={() => onChange(score)} required />
        <span><Icon name="star" size={25} /></span>
      </label>)}
    </div>
  </fieldset>;
}
