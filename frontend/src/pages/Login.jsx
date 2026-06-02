import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../utils/roleHome';

export default function Login() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await auth.login(email, password, role);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (loginError) {
      setError(loginError.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const fillSuperAdmin = () => {
    setEmail('superadmin@saas.local');
    setPassword('SuperAdmin@123');
    setRole('super_admin');
  };

  return (
    <div className="grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={handleSubmit} className="glass w-full max-w-md rounded-3xl p-8 shadow-glow">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-orange-500">Welcome back</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Sign in</h1>
        <p className="mt-2 text-sm text-slate-600">Choose how you are signing in, then enter your account details.</p>

        <div className="mt-6 space-y-4">
          <select
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-orange-400"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="user">User</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
            <option value="super_admin">Super Admin</option>
          </select>
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-orange-400"
            placeholder="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-orange-400"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        {error ? <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Login'}
        </button>

        <button
          type="button"
          onClick={fillSuperAdmin}
          className="mt-3 w-full rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-100"
        >
          Use Super Admin demo account
        </button>

        <p className="mt-4 rounded-2xl bg-slate-100 px-3 py-2 text-xs text-slate-600">
          Super Admin: superadmin@saas.local / SuperAdmin@123
        </p>

        <p className="mt-4 text-sm text-slate-600">
          No account yet? <Link to="/register" className="font-semibold text-orange-600">Create one</Link>
        </p>
      </form>
    </div>
  );
}
