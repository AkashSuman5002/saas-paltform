import { useEffect, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const auth = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    http
      .get('/dashboard/user')
      .then((res) => setProfile(res.data.profile))
      .catch(() => setProfile(auth?.user || null))
      .finally(() => setLoading(false));
  }, [auth?.user]);

  if (auth?.user?.role !== 'user') {
    return (
      <p className="text-slate-600">
        Profile page is for user accounts only. Admins use the platform dashboard.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Account</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">My profile</h1>
      </div>

      <article className="glass max-w-lg rounded-3xl p-6 shadow-glow">
        {loading ? (
          <p className="text-slate-600">Loading…</p>
        ) : (
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-slate-500">Full name</dt>
              <dd className="text-lg font-bold text-slate-900">{profile?.name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{profile?.email}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Account type</dt>
              <dd className="font-medium capitalize text-slate-900">{profile?.role}</dd>
            </div>
            <div>
              <dt className="text-slate-500">User ID</dt>
              <dd className="font-mono text-xs text-slate-700">{profile?.id}</dd>
            </div>
          </dl>
        )}
      </article>
    </div>
  );
}
