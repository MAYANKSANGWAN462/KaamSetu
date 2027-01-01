// Purpose: The worker's side of the money for one finished work. payment is null when the
// hirer has not written anything down yet.
import { useState } from 'react'
import toast from 'react-hot-toast'
import { paymentService } from '../../services'
import { errorText } from '../../utils/errors'
import { rupees } from '../../utils/words'
import { DoneIcon, LoadingIcon, MoneyIcon, WaitingIcon } from '../common/icons'

const GotMoney = ({ payment, hirerName, onConfirmed }) => {
  const [saving, setSaving] = useState(false)
  const line = 'flex items-start gap-3 text-base font-semibold'

  if (!payment || payment.status === 'pending_online') {
    return (
      <p className={`${line} text-title`}>
        <WaitingIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
        The work is finished. Waiting for {hirerName} to pay.
      </p>
    )
  }
  if (payment.status !== 'logged_by_hirer') {
    return (
      <p className={`${line} text-emerald-800 dark:text-emerald-300`}>
        <DoneIcon className="mt-0.5 h-5 w-5 flex-shrink-0" />
        You got {rupees(payment.amount)} {payment.status === 'paid_online' ? 'online' : 'in cash'}
      </p>
    )
  }

  const confirm = async () => {
    setSaving(true)
    try {
      await paymentService.confirmPayment(payment._id)
      toast.success('Thank you. It is saved.')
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
        {hirerName} says you got {rupees(payment.amount)} in cash. Is it true?
      </p>
      <button type="button" onClick={confirm} disabled={saving} className="btn btn-main w-full">
        {saving ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <DoneIcon className="h-5 w-5" />}
        Yes, I got the money
      </button>
      <p className="text-base text-soft">If not, do not tap. Talk to {hirerName} first.</p>
    </div>
  )
}

export default GotMoney
