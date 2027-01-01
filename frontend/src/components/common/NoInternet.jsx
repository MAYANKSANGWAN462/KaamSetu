// Purpose: The screen when not even the texts could be downloaded. So it carries its own
// words, in the two languages most people read. The only file that may.
import { ErrorIcon, ReopenIcon } from './icons'

const NoInternet = () => (
  <div className="flex min-h-[var(--app-height)] flex-col items-center justify-center gap-5 px-6 text-center">
    <ErrorIcon className="h-12 w-12 text-[#c8933a]" />
    <p lang="hi" className="text-xl font-bold text-title">इंटरनेट नहीं चल रहा। इंटरनेट देखें और फिर से करें।</p>
    <p lang="en" className="text-lg text-title">No internet right now. Please check it and try again.</p>
    <button type="button" onClick={() => window.location.reload()} className="btn btn-main btn-big max-w-sm">
      <ReopenIcon className="h-5 w-5" />
      <span lang="hi">फिर से करें</span> / <span lang="en">Try again</span>
    </button>
  </div>
)

export default NoInternet
