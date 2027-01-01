// Purpose: The first screen of the first visit: which language? One tap, and the page the
// person came for opens. The question is asked in the languages themselves.
import { READY_LANGUAGES, phoneLanguage } from '../../locales/languages'
import KaamSetuWordmark from './KaamSetuWordmark'
import LanguageChoices from './LanguageChoices'
import Page from './Page'

// The phone's language first. More than two questions would be a page to read.
const QUESTIONS = [...READY_LANGUAGES]
  .sort((a, b) => (b.code === phoneLanguage()) - (a.code === phoneLanguage()))
  .slice(0, 2)

const LanguageScreen = () => (
  <main className="flex flex-1 flex-col">
    <Page width="md" center>
      <div>
        <div className="mb-8 text-center"><KaamSetuWordmark size="lg" /></div>
        <h1 className="mb-6 text-center">
          {QUESTIONS.map(({ code, choose }, i) => (
            <span key={code} lang={code} className={`block ${i ? 'mt-1 text-lg font-semibold text-soft' : 'text-2xl font-black text-title'}`}>{choose}</span>
          ))}
        </h1>
        <LanguageChoices first />
      </div>
    </Page>
  </main>
)

export default LanguageScreen
