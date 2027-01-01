// Purpose: The one owner of page space. It alone decides the space under the header and
// above the phone tab bar, the side padding, the widest a page may be, and its height.
// Pages must not set these themselves. The sizes are in styles/index.css.

import usePageTitle from '../../hooks/usePageTitle'

const WIDTHS = {
  md: 'max-w-md',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
}

/** Side padding and widest size. Alone, only for sections inside a flush page. */
export const PageWidth = ({ width = '6xl', className = '', children }) => (
  <div className={`w-full mx-auto px-4 ${WIDTHS[width]} ${className}`}>{children}</div>
)

/**
 * title:  the name of the page in the browser tab
 * width:  widest size of the content
 * center: puts short content in the middle of the screen
 * flush:  the page touches the header and both sides (banners, split screens). Use
 *         PageWidth for the sections inside it.
 */
const Page = ({ title, width, center = false, flush = false, children }) => {
  usePageTitle(title)
  return (
    <div className={`page ${center ? 'page-center' : ''} ${flush ? 'page-flush' : ''}`}>
      {flush ? children : <PageWidth width={width}>{children}</PageWidth>}
    </div>
  )
}

export default Page
