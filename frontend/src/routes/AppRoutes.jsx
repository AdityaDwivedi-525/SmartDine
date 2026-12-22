import { Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout.jsx'
import DashboardShellPage from '../pages/DashboardShellPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import RegisterOwnerPage from '../pages/RegisterOwnerPage.jsx'
import WelcomePage from '../pages/WelcomePage.jsx'
import { USER_ROLES } from '../utils/auth.js'
import ProtectedRoute from './ProtectedRoute.jsx'
import PublicOnlyRoute from './PublicOnlyRoute.jsx'

function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<WelcomePage />} />
      </Route>

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterOwnerPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.OWNER]} />}>
        <Route
          path="/owner/dashboard"
          element={
            <DashboardShellPage
              title="Owner Workspace"
              description="Your restaurant owner account is authenticated and ready for operations."
            />
          }
        />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.KITCHEN]} />}>
        <Route
          path="/kitchen/dashboard"
          element={
            <DashboardShellPage
              title="Kitchen Workspace"
              description="Your kitchen staff account is authenticated and ready for incoming orders."
            />
          }
        />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.WAITER]} />}>
        <Route
          path="/waiter/dashboard"
          element={
            <DashboardShellPage
              title="Waiter Workspace"
              description="Your waiter account is authenticated and ready for table service."
            />
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes
