// Purpose: How much, and for what. The number keypad opens, or one of the usual amounts is tapped.
import { useTranslation } from 'react-i18next'
import { PRICE_PRESETS, WAGE_UNITS } from '../../utils/constants'
import { plainDigits, rupees } from '../../utils/format'

const UNIT_WORDS = { daily: 'jobs.forOneDay', hourly: 'jobs.forOneHour', job: 'jobs.forAllWork' }

const PayPicker = ({ amount, unit, onAmount, onUnit, label }) => {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="pay" className="field-label">{label}</label>
        <div className="relative">
          <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-brand">₹</span>
          <input
            id="pay"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(e) => onAmount(plainDigits(e.target.value).replace(/[^\d.]/g, '').slice(0, 9))}
            className="field pl-11 text-2xl font-bold"
          />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {PRICE_PRESETS.map((price) => (
          <button key={price} type="button" aria-pressed={Number(amount) === price} onClick={() => onAmount(String(price))} className="choice min-h-12 justify-center px-1">
            {rupees(price)}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label={t('jobs.thisMoneyIs')}>
        {WAGE_UNITS.map((value) => (
          <button key={value} type="button" aria-pressed={unit === value} onClick={() => onUnit(value)} className="choice min-h-12 justify-center">
            {t(UNIT_WORDS[value])}
          </button>
        ))}
      </div>
    </div>
  )
}

export default PayPicker
