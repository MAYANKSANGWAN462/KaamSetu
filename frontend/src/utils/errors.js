// Purpose: What to tell the person when a request fails. Most services throw the server's
// message as text, some throw the whole error. This reads both.
export const errorText = (error, fallback = 'This did not work. Please try again.') => {
  const fromServer = error?.response?.data?.message
  if (fromServer) return fromServer
  const text = typeof error === 'string' ? error : error?.message
  if (/network error|timeout/i.test(text || '')) return 'No internet right now. Please check it and try again.'
  return typeof error === 'string' && error ? error : fallback
}
