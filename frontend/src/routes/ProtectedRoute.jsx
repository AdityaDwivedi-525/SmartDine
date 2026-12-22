import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen.jsx'
import { getDashboardRouteForRole } from '../utils/auth.js'

function ProtectedRoute({ allowedRoles }) {
  const location = useLocation()
  const { isAuthenticated, isInitialized, user } = useSelector(
    (state) => state.auth,
  )

  if (!isInitialized) {
    return <LoadingScreen />
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user.role)
  ) {
    return <Navigate to={getDashboardRouteForRole(user.role)} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
