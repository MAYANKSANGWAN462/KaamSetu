// Purpose: Goes back one page. Someone who opened a link directly goes to the home screen.
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BackIcon } from './icons'

const BackButton = ({ onClick }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { key } = useLocation()
  const back = () => (key === 'default' ? navigate('/', { replace: true }) : navigate(-1))
  return (
    <button type="button" onClick={onClick || back} className="btn btn-plain mb-4">
      <BackIcon className="h-5 w-5" />
      {t('common.back')}
    </button>
  )
}

export default BackButton
