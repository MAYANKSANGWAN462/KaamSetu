// Purpose: One worker in a list: picture, name, work, pay, distance, free or busy, and one
// button. Busy people are shown too, and can be contacted.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { distanceText, payText, placeText, workLabel } from '../../utils/words'
import Avatar from '../common/Avatar'
import { FreeStatus } from '../common/StatusBadge'
import { LocationIcon, MoneyIcon, NextIcon, StarIcon, categoryIcon } from '../common/icons'

const WorkerCard = ({ worker }) => {
  const { t } = useTranslation()
  const person = worker.userId
  const Picture = categoryIcon(worker.category)
  const far = distanceText(worker.distanceKm)
  const place = worker.location?.address || person.location?.city
  return (
    <li className="panel flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <Avatar person={person} className="h-16 w-16 text-2xl" />
        <div className="min-w-0">
          <h2 className="mb-0 text-lg font-bold leading-snug text-title [overflow-wrap:anywhere]">{person.name}</h2>
          <p className="flex items-center gap-2 text-base font-semibold text-brand">
            <Picture className="h-5 w-5 flex-shrink-0" />
            {workLabel(worker.category)}
          </p>
          <div className="mt-2"><FreeStatus isFree={worker.isAvailable} /></div>
        </div>
      </div>
      <div className="space-y-2 text-base text-title">
        <p className="flex items-center gap-3">
          <MoneyIcon className="h-5 w-5 flex-shrink-0 text-[#c8933a]" />
          {payText(worker.wage)}
        </p>
        {(far || place) && (
          <p className="flex items-start gap-3">
            <LocationIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{[far, place && placeText({ address: place })].filter(Boolean).join(', ')}</span>
          </p>
        )}
        {worker.rating?.count > 0 && (
          <p className="flex items-center gap-3">
            <StarIcon className="h-5 w-5 flex-shrink-0 text-[#c8933a]" />
            {t('workers.ofFiveStars', { stars: worker.rating.avg })}
          </p>
        )}
      </div>
      <Link to={`/worker/${person._id}`} className="btn btn-main mt-auto">
        {t('workers.seePerson')}
        <NextIcon className="h-5 w-5" />
      </Link>
    </li>
  )
}

export default WorkerCard
