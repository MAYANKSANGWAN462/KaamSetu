// Purpose: Remembers the page a person wanted before they had to sign in. It is kept in
// sessionStorage, because signing in with Google leaves the website and comes back.
const KEY = 'kaamsetu-after-login'

/** Only addresses of this website. "//other.site" would leave it. */
const isOwnPage = (path) => typeof path === 'string' && /^\/(?![/\\])/.test(path)

export const loginPath = (wanted) => `/login?redirect=${encodeURIComponent(wanted)}`

export const rememberPage = (path) => {
  try {
    if (isOwnPage(path)) sessionStorage.setItem(KEY, path)
  } catch {
    // Without it the person lands on the home screen.
  }
}

/** The page to open after signing in. Asking forgets it. */
export const takePage = () => {
  try {
    const path = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return isOwnPage(path) ? path : '/'
  } catch {
    return '/'
  }
}
