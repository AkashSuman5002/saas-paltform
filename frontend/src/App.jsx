import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Plans from './pages/Plans';
import Checkout from './pages/Checkout';
import Billing from './pages/Billing';
import Purchases from './pages/Purchases';
import Users from './pages/Users';
import StaffManagement from './pages/StaffManagement';
import Tickets from './pages/Tickets';
import Profile from './pages/Profile';
import SuperAdmin from './pages/SuperAdmin';
import NotFound from './pages/NotFound';
import HomeRedirect from './components/HomeRedirect';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />

        <Route
          path="/plans"
          element={
            <ProtectedRoute roles={['user']}>
              <Plans />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout/:purchaseId"
          element={
            <ProtectedRoute roles={['user']}>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/billing"
          element={
            <ProtectedRoute roles={['user']}>
              <Billing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute roles={['user']}>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tickets"
          element={
            <ProtectedRoute roles={['user', 'staff']}>
              <Tickets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/users"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <StaffManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/purchases"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <Purchases />
            </ProtectedRoute>
          }
        />

        <Route path="/team" element={<Navigate to="/users" replace />} />
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <SuperAdmin />
            </ProtectedRoute>
          }
        />
      </Route>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
