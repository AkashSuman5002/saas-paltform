import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../utils/roleHome';

export default function HomeRedirect() {
  const auth = useAuth();

  if (!auth || auth.loading) {
    return <div className="grid min-h-screen place-items-center text-slate-600">Loading...</div>;
  }

  if (!auth.user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getHomePathForRole(auth.user.role)} replace />;
}
