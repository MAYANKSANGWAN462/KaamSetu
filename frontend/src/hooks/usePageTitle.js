// Purpose: The name of the page in the browser tab, in the chosen language.
import { useEffect } from 'react'
import { config } from '../config'

const usePageTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} - ${config.appName}` : config.appName
  }, [title])
}

export default usePageTitle
