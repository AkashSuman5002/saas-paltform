import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AdminDashboard from './AdminDashboard';
import StaffDashboard from './StaffDashboard';
import UserDashboard from './UserDashboard';

export default function Dashboard() {
  const auth = useAuth();
  const role = auth?.user?.role;

  if (role === 'super_admin') {
    return <Navigate to="/super-admin" replace />;
  }

  if (role === 'admin') {
    return <AdminDashboard />;
  }

  if (role === 'staff') {
    return <StaffDashboard />;
  }

  return <UserDashboard />;
}
