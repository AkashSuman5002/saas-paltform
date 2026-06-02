import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItemClass = ({ isActive }) =>
  `rounded-full px-4 py-2 text-sm font-medium transition ${
    isActive ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'
  }`;

export default function Layout() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth) {
    return null;
  }

  const { user, logout } = auth;
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const isUser = user?.role === 'user';
  const isSuperAdmin = user?.role === 'super_admin';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div
      className="min-h-screen text-slate-900"
      style={{
        backgroundImage: 'linear-gradient(to bottom, #f8fafc 0%, #ffffff 55%, #fff7ed 100%)'
      }}
    >
      <header className="sticky top-0 z-20 border-b border-white/60 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="text-lg font-black tracking-tight text-slate-900">
            SaaS Starter
          </Link>
          <nav className="flex flex-wrap items-center gap-2">
            <NavLink
              to={isSuperAdmin ? '/super-admin' : '/dashboard'}
              className={navItemClass}
            >
              {isSuperAdmin || isAdmin ? 'Platform' : 'Dashboard'}
            </NavLink>

            {isUser && (
              <>
                <NavLink to="/plans" className={navItemClass}>Plans</NavLink>
                <NavLink to="/billing" className={navItemClass}>Billing</NavLink>
                <NavLink to="/tickets" className={navItemClass}>Tickets</NavLink>
                <NavLink to="/profile" className={navItemClass}>Profile</NavLink>
              </>
            )}

            {isAdmin && (
              <>
                <NavLink to="/users" className={navItemClass}>Users</NavLink>
                <NavLink to="/staff" className={navItemClass}>Staff</NavLink>
                <NavLink to="/purchases" className={navItemClass}>Purchases</NavLink>
              </>
            )}

            {isSuperAdmin && (
              <>
                <NavLink to="/users" className={navItemClass}>All users</NavLink>
                <NavLink to="/staff" className={navItemClass}>Staff</NavLink>
                <NavLink to="/purchases" className={navItemClass}>All purchases</NavLink>
              </>
            )}

            {isStaff && (
              <>
                <NavLink to="/dashboard" className={navItemClass}>Staff</NavLink>
                <NavLink to="/tickets" className={navItemClass}>Tickets</NavLink>
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5"
            >
              Logout
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
