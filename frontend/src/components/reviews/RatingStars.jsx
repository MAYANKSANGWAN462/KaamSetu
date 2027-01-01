// Purpose: One to five stars. With onChange they can be tapped.
import { useTranslation } from 'react-i18next'
import { StarIcon } from '../common/icons'

const WORDS = ['', 'workers.stars1', 'workers.stars2', 'workers.stars3', 'workers.stars4', 'workers.stars5']

const RatingStars = ({ rating = 0, onChange }) => {
  const { t } = useTranslation()
  if (!onChange) {
    return (
      <span className="inline-flex items-center gap-1" role="img" aria-label={t('workers.ofFiveStars', { stars: rating })}>
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon key={star} className={`h-5 w-5 ${star <= Math.round(rating) ? 'text-[#c8933a]' : 'text-gray-300 dark:text-white/20'}`} />
        ))}
      </span>
    )
  }
  return (
    <div>
      <div className="grid max-w-sm grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" aria-pressed={rating === star} aria-label={t('workers.starMeans', { stars: star, words: t(WORDS[star]) })} onClick={() => onChange(star)} className="flex h-14 items-center justify-center rounded-xl">
            <StarIcon className={`h-10 w-10 ${star <= rating ? 'text-[#c8933a]' : 'text-gray-300 dark:text-white/25'}`} />
          </button>
        ))}
      </div>
      <p className="mt-1 min-h-6 text-base font-bold text-brand">{rating > 0 && t(WORDS[rating])}</p>
    </div>
  )
}

export default RatingStars
