// Purpose: One large button for each language, in its own letters. Used on the first screen,
// in the header and in My details.
import { useLanguage } from '../../context/LanguageContext'
import { READY_LANGUAGES, phoneLanguage } from '../../locales/languages'
import { DoneIcon, LoadingIcon } from './icons'

/** first: on the first visit. The language of the phone is on top and says so. */
const LanguageChoices = ({ first = false, onDone }) => {
  const { language, changing, choose } = useLanguage()
  const phone = first ? phoneLanguage() : null
  const languages = [...READY_LANGUAGES].sort((a, b) => (b.code === phone) - (a.code === phone))

  const pick = async (code) => {
    if (await choose(code)) onDone?.()
  }

  return (
    <div className={`grid gap-3 ${first ? '' : 'sm:grid-cols-2'}`}>
      {languages.map(({ code, name, yours }) => {
        const isOn = first ? code === phone : code === language
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={first ? undefined : isOn}
            disabled={Boolean(changing)}
            onClick={() => pick(code)}
            className={`choice ${first ? 'min-h-20 text-2xl' : 'min-h-14 text-lg'} ${first && isOn ? 'border-[#a8601f] dark:border-[#e0a458]' : ''}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{name}</span>
              {first && isOn && <span className="block text-base font-normal text-soft">{yours}</span>}
            </span>
            {changing === code
              ? <LoadingIcon className="h-6 w-6 flex-shrink-0 animate-spin text-brand" />
              : isOn && !first && <DoneIcon className="h-6 w-6 flex-shrink-0 text-brand" />}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageChoices
