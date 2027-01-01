// Purpose: The worker's side of the money for one finished work. payment is null when the
// hirer has not written anything down yet.
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { paymentService } from '../../services'
import { errorText } from '../../utils/errors'
import { rupees } from '../../utils/words'
import { DoneIcon, LoadingIcon, MoneyIcon, WaitingIcon } from '../common/icons'

const GotMoney = ({ payment, hirerName, onConfirmed }) => {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const line = 'flex items-start gap-3 text-base font-semibold'

  if (!payment || payment.status === 'pending_online') {
    return (
      <p className={`${line} text-title`}>
        <WaitingIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
        {t('payments.waitingForPay', { name: hirerName })}
      </p>
    )
  }
  if (payment.status !== 'logged_by_hirer') {
    return (
      <p className={`${line} text-emerald-800 dark:text-emerald-300`}>
        <DoneIcon className="mt-0.5 h-5 w-5 flex-shrink-0" />
        {t(payment.status === 'paid_online' ? 'payments.youGotOnline' : 'payments.youGotCash', { money: rupees(payment.amount) })}
      </p>
    )
  }

  const confirm = async () => {
    setSaving(true)
    try {
      await paymentService.confirmPayment(payment._id)
      toast.success(t('payments.thanksSaved'))
      onConfirmed()
    } catch (error) {
      toast.error(errorText(error))
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border-2 border-[#a8601f] bg-[#fff6e8] p-4 dark:border-[#e0a458] dark:bg-[#e0a458]/10">
      <p className={`${line} text-title`}>
        <MoneyIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand" />
        {t('payments.isItTrue', { name: hirerName, money: rupees(payment.amount) })}
      </p>
      <button type="button" onClick={confirm} disabled={saving} className="btn btn-main w-full">
        {saving ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <DoneIcon className="h-5 w-5" />}
        {t('payments.yesGotIt')}
      </button>
      <p className="text-base text-soft">{t('payments.ifNot', { name: hirerName })}</p>
    </div>
  )
}

export default GotMoney
