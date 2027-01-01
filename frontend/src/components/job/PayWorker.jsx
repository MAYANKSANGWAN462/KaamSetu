// Purpose: The hirer pays one worker after the work: cash in the hand, or online. Cash counts
// after the worker said "Yes, I got the money".
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { paymentService } from '../../services'
import useRazorpay from '../../hooks/useRazorpay'
import { errorText } from '../../utils/errors'
import { rupees } from '../../utils/words'
import { DoneIcon, LoadingIcon, MoneyIcon, OnlinePaymentIcon, WaitingIcon } from '../common/icons'

const line = 'flex items-start gap-3 text-base font-semibold'

/** What is known about the money, for the hirer. */
const PaidLine = ({ payment, name }) => {
  const amount = rupees(payment.amount)
  if (payment.status === 'paid_online' || payment.status === 'confirmed_by_worker') {
    return (
      <p className={`${line} text-emerald-800 dark:text-emerald-300`}>
        <DoneIcon className="mt-0.5 h-5 w-5 flex-shrink-0" />
        {payment.status === 'paid_online' ? `You paid ${amount} online` : `${name} got ${amount} in cash`}
      </p>
    )
  }
  return (
    <p className={`${line} text-title`}>
      <WaitingIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#c8933a]" />
      {`You gave ${amount} in cash. Waiting for ${name} to say yes.`}
    </p>
  )
}

const PayWorker = ({ application, payment, wage, onPaid }) => {
  const { user } = useAuth()
  const name = application.workerId.name
  const openCheckout = useRazorpay()
  const [amount, setAmount] = useState(String(payment?.amount || wage?.amount || ''))
  const [busy, setBusy] = useState('')
  // The server keeps the amount of an online payment that was started, and takes no cash then
  const isStarted = payment?.status === 'pending_online'
  if (payment && !isStarted) return <PaidLine payment={payment} name={name} />

  const value = Number(amount)
  const check = () => {
    if (value > 0) return true
    toast.error('Write how much money you pay.')
    return false
  }

  const payCash = async () => {
    if (!check()) return
    setBusy('cash')
    try {
      await paymentService.logPayment(application._id, value)
      toast.success(`Saved. ${name} will be asked to say yes.`)
      onPaid()
    } catch (error) {
      toast.error(errorText(error))
    }
    setBusy('')
  }

  const payOnline = async () => {
    if (!check()) return
    setBusy('online')
    try {
      const { data: order } = await paymentService.createOrder(application._id, value)
      await openCheckout({
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        key: order.key,
        description: `Pay for ${name}`,
        prefillName: user?.name,
        prefillEmail: user?.email,
        prefillContact: user?.phone,
        onSuccess: async (answer) => {
          try {
            await paymentService.verifyPayment({ ...answer, applicationId: application._id })
            toast.success(`You paid ${name}.`)
          } catch (error) {
            toast.error(errorText(error, 'The payment could not be checked. Please wait a few minutes before you pay again.'))
          }
          onPaid()
        },
        onError: (message) => toast.error(message || 'The payment did not work. Please try again.'),
        onDismiss: () => toast('You did not pay.'),
      })
    } catch (error) {
      toast.error(errorText(error))
    }
    setBusy('')
  }

  return (
    <div className="space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
      <label htmlFor={`pay-${application._id}`} className="field-label">{isStarted ? `You started to pay ${name} online` : `How much do you pay ${name}?`}</label>
      <div className="relative">
        <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-black text-brand">₹</span>
        <input id={`pay-${application._id}`} inputMode="decimal" autoComplete="off" readOnly={isStarted} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 9))} className="field pl-10 text-xl font-bold" />
      </div>
      <div className={`grid gap-3 ${isStarted ? '' : 'sm:grid-cols-2'}`}>
        {!isStarted && (
          <button type="button" onClick={payCash} disabled={Boolean(busy)} className="btn btn-main">
            {busy === 'cash' ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <MoneyIcon className="h-5 w-5" />}
            I gave cash
          </button>
        )}
        <button type="button" onClick={payOnline} disabled={Boolean(busy)} className={`btn ${isStarted ? 'btn-main' : 'btn-plain'}`}>
          {busy === 'online' ? <LoadingIcon className="h-5 w-5 animate-spin" /> : <OnlinePaymentIcon className={`h-5 w-5 ${isStarted ? '' : 'text-brand'}`} />}
          {isStarted ? 'Finish paying online' : 'Pay online (UPI, card)'}
        </button>
      </div>
    </div>
  )
}

export default PayWorker
