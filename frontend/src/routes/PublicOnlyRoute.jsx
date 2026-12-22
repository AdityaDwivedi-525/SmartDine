import { useSelector } from 'react-redux'
import { Navigate, Outlet } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen.jsx'
import { getDashboardRouteForRole } from '../utils/auth.js'

function PublicOnlyRoute() {
  const { isAuthenticated, isInitialized, user } = useSelector(
    (state) => state.auth,
  )

  if (!isInitialized) {
    return <LoadingScreen />
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardRouteForRole(user.role)} replace />
  }

  return <Outlet />
}

export default PublicOnlyRoute
