import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../utils/roleHome';
import http from '../api/http';

const OWN_WORKSPACE = '__own__';
const restrictedRoles = {
  staff: 'Staff accounts are created by an admin from Staff Management.',
  super_admin: 'Super admin accounts are created by the platform owner.'
};

export default function Register() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'user',
    companyName: '',
    organizationId: ''
  });
  const [joinOptions, setJoinOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (form.role !== 'user') {
      return;
    }

    setLoadingOptions(true);
    http
      .get('/organizations/join-options')
      .then((res) => {
        const options = res.data.options || [];
        setJoinOptions(options);
        if (options.length === 1) {
          setForm((current) => ({ ...current, organizationId: options[0].organizationId }));
        } else if (options.length === 0) {
          setForm((current) => ({ ...current, organizationId: OWN_WORKSPACE }));
        }
      })
      .catch(() => setJoinOptions([]))
      .finally(() => setLoadingOptions(false));
  }, [form.role]);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!auth?.register) {
      setError('App is still loading. Please try again in a moment.');
      return;
    }

    if (restrictedRoles[form.role]) {
      setError(restrictedRoles[form.role]);
      return;
    }

    if (form.role === 'user' && !form.organizationId) {
      setError('Please select which admin you want to join.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        companyName: form.role === 'admin' ? form.companyName : undefined,
        organizationId: form.role === 'user' ? form.organizationId : undefined,
        useOwnWorkspace: form.role === 'user' && form.organizationId === OWN_WORKSPACE
      };

      const user = await auth.register(payload);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (registerError) {
      const apiMessage = registerError.response?.data?.message;
      const apiDetail = registerError.response?.data?.error;
      if (apiMessage) {
        setError(apiDetail ? `${apiMessage} (${apiDetail})` : apiMessage);
      } else if (registerError.message === 'Network Error') {
        setError('Cannot reach the server. Make sure the backend is running on port 5000.');
      } else {
        setError(registerError.message || 'Registration failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={handleSubmit} className="glass w-full max-w-md rounded-3xl p-8 shadow-glow">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Create account</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Create your account</h1>
        <p className="mt-2 text-sm text-slate-600">
          Choose the account type you want to create.
        </p>

        <div className="mt-6 space-y-4">
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
            placeholder="Full name"
            value={form.name}
            onChange={updateField('name')}
            required
          />
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={updateField('email')}
            required
          />
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={updateField('password')}
            minLength={6}
            required
          />
          <select
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
            value={form.role}
            onChange={updateField('role')}
          >
            <option value="user">User (join a company)</option>
            <option value="admin">Admin (create a company)</option>
            <option value="staff">Staff (created by admin)</option>
            <option value="super_admin">Super Admin (owner only)</option>
          </select>

          {restrictedRoles[form.role] ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {restrictedRoles[form.role]}
            </p>
          ) : null}

          {form.role === 'admin' ? (
            <input
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
              placeholder="Company name"
              value={form.companyName}
              onChange={updateField('companyName')}
              required
            />
          ) : null}

          {form.role === 'user' ? (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Which admin do you want to join?
              </label>
              <select
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                value={form.organizationId}
                onChange={updateField('organizationId')}
                required
                disabled={loadingOptions}
              >
                <option value="">
                  {loadingOptions ? 'Loading admins...' : 'Select admin / company'}
                </option>
                {joinOptions.map((option) => (
                  <option key={option.organizationId} value={option.organizationId}>
                    {option.adminName} — {option.companyName}
                  </option>
                ))}
                <option value={OWN_WORKSPACE}>Start my own workspace (no admin)</option>
              </select>
              {joinOptions.length === 0 && !loadingOptions ? (
                <p className="mt-2 text-xs text-slate-500">
                  No admins found yet. You can start your own workspace or register as admin first.
                </p>
              ) : null}
              {form.organizationId && form.organizationId !== OWN_WORKSPACE ? (
                <p className="mt-2 text-xs text-teal-700">
                  You will appear on that admin&apos;s dashboard when you register or buy a plan.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {error ? <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

        <button
          type="submit"
          disabled={submitting || Boolean(restrictedRoles[form.role])}
          className="mt-6 w-full rounded-2xl bg-teal-600 px-4 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>

        <p className="mt-4 text-sm text-slate-600">
          Already have an account? <Link to="/login" className="font-semibold text-orange-600">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
