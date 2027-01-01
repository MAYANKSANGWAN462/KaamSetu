// Purpose: Pages that need a signed-in person. Anyone else signs in first and then gets the
// page they wanted. What a person chose at home plays no part here.
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useIsPresent } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { loginPath } from '../utils/afterLogin'
import Page from '../components/common/Page'
import { Waiting } from '../components/common/Notice'

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth()
  const { pathname, search } = useLocation()
  const isPresent = useIsPresent() // false while the page fades out, for example after signing out

  if (loading && !isAuthenticated) return <Page width="md" center><Waiting /></Page>
  if (!isAuthenticated && !isPresent) return null
  if (!isAuthenticated) return <Navigate to={loginPath(pathname + search)} replace />
  return <Outlet />
}

export default ProtectedRoute
