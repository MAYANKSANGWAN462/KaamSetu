// Purpose: While a screen uses this, --app-height is the part of the screen that is really
// visible. A phone keyboard covers the page without making 100dvh smaller, so without this
// the text box of a chat would be hidden behind the keyboard.
import { useLayoutEffect } from 'react'

const useVisibleHeight = () => {
  useLayoutEffect(() => {
    const view = window.visualViewport
    if (!view) return undefined
    const root = document.documentElement

    const update = () => {
      if (view.scale > 1.01) return // zoomed in with two fingers, not a keyboard
      root.style.setProperty('--app-height', `${Math.round(view.height)}px`)
      // iPhones push the page up when the keyboard opens. The page already fits, so undo it.
      if (view.offsetTop > 0 || window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' })
    }

    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
      root.style.removeProperty('--app-height')
    }
  }, [])
}

export default useVisibleHeight
