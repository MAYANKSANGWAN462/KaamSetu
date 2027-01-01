// Purpose: How was this worker? Stars are enough, words are optional.
import { useState } from 'react'
import toast from 'react-hot-toast'
import { reviewService } from '../../services'
import { errorText } from '../../utils/errors'
import { LoadingIcon } from '../common/icons'
import RatingStars from './RatingStars'

const ReviewForm = ({ workerId, workerName, jobId, onDone }) => {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await reviewService.createReview({ workerId, jobId, rating, comment: comment.trim() })
      toast.success('Thank you. Your stars are saved.')
      onDone()
    } catch (error) {
      toast.error(errorText(error))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
      <p className="text-base font-bold text-title">How was the work of {workerName}?</p>
      <RatingStars rating={rating} onChange={setRating} />
      {rating > 0 && (
        <>
          <label htmlFor={`comment-${workerId}`} className="field-label">A few words. You can leave this empty.</label>
          <textarea id={`comment-${workerId}`} rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} className="field resize-none" />
          <button type="submit" disabled={saving} className="btn btn-main w-full">
            {saving && <LoadingIcon className="h-5 w-5 animate-spin" />}
            {saving ? 'Saving…' : 'Give stars'}
          </button>
        </>
      )}
    </form>
  )
}

export default ReviewForm
