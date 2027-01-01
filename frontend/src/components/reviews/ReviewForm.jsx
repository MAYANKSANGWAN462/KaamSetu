// Purpose: How was this worker? Stars are enough, words are optional.
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { reviewService } from '../../services'
import { errorText } from '../../utils/errors'
import { LoadingIcon } from '../common/icons'
import RatingStars from './RatingStars'

const ReviewForm = ({ workerId, workerName, jobId, onDone }) => {
  const { t } = useTranslation()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await reviewService.createReview({ workerId, jobId, rating, comment: comment.trim() })
      toast.success(t('workers.starsSaved'))
      onDone()
    } catch (error) {
      toast.error(errorText(error))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
      <p className="text-base font-bold text-title">{t('workers.howWasWork', { name: workerName })}</p>
      <RatingStars rating={rating} onChange={setRating} />
      {rating > 0 && (
        <>
          <label htmlFor={`comment-${workerId}`} className="field-label">{t('workers.fewWords')}</label>
          <textarea id={`comment-${workerId}`} rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} className="field resize-none" />
          <button type="submit" disabled={saving} className="btn btn-main w-full">
            {saving && <LoadingIcon className="h-5 w-5 animate-spin" />}
            {saving ? t('common.saving') : t('workers.giveStars')}
          </button>
        </>
      )}
    </form>
  )
}

export default ReviewForm
