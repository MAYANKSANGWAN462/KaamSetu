// Purpose: One job in a list: picture, pay, distance, day, and one button. The rest is on
// the page of the job.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { dayText, distanceText, jobAloud, jobTitle, payText, placeText } from '../../utils/words'
import ListenButton from '../common/ListenButton'
import { CalendarIcon, LocationIcon, NextIcon, categoryIcon } from '../common/icons'

const JobCard = ({ job }) => {
  const { t } = useTranslation()
  const Picture = categoryIcon(job.category)
  const far = distanceText(job.distanceKm)
  return (
    <li className="panel flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-[#c8933a]/15">
          <Picture className="h-9 w-9 text-brand" />
        </span>
        <div className="min-w-0">
          <h2 className="mb-0 text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{jobTitle(job.title)}</h2>
          <p className="text-xl font-black text-brand">{payText(job.wage)}</p>
        </div>
      </div>
      <div className="space-y-2 text-base text-title">
        <p className="flex items-start gap-3">
          <LocationIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{far ? `${far}, ${placeText(job.location)}` : placeText(job.location)}</span>
        </p>
        <p className="flex items-center gap-3">
          <CalendarIcon className="h-5 w-5 flex-shrink-0 text-[#c8933a]" />
          {dayText(job.startDate)}
        </p>
      </div>
      <div className="mt-auto flex gap-3">
        <ListenButton text={jobAloud(job)} className="px-4" />
        <Link to={`/jobs/${job._id}`} className="btn btn-main flex-1">
          {t('jobs.seeWork')}
          <NextIcon className="h-5 w-5" />
        </Link>
      </div>
    </li>
  )
}

export default JobCard
