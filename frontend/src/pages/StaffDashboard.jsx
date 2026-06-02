import { useCallback, useEffect, useMemo, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';
import AddUserForm from '../components/AddUserForm';

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString();
}

export default function StaffDashboard() {
  const auth = useAuth();
  const user = auth?.user;
  const permissions = user?.permissions || [];
  const canView = permissions.includes('users.view');
  const canCreate = permissions.includes('users.create');
  const canEdit = permissions.includes('users.edit');
  const canDelete = permissions.includes('users.delete');

  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editForm, setEditForm] = useState({ name: '', email: '', password: '' });

  const loadUsers = useCallback(() => {
    if (!canView) {
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    http
      .get('/users')
      .then((res) => {
        const assignedUsers = res.data.users || [];
        setUsers(assignedUsers);
        setSelectedUserId((current) => current || assignedUsers[0]?.id || '');
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Could not load assigned users');
        setUsers([]);
      })
      .finally(() => setLoading(false));
  }, [canView]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!selectedUserId || !canView) {
      setDetail(null);
      return;
    }

    setDetailLoading(true);
    setError('');
    http
      .get(`/users/${selectedUserId}`)
      .then((res) => {
        setDetail(res.data);
        setEditForm({
          name: res.data.user?.name || '',
          email: res.data.user?.email || '',
          password: ''
        });
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Could not load user detail');
        setDetail(null);
      })
      .finally(() => setDetailLoading(false));
  }, [canView, selectedUserId]);

  const stats = useMemo(() => ({ assigned: users.length }), [users.length]);

  const updateUser = async (event) => {
    event.preventDefault();
    if (!detail?.user) return;

    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        name: editForm.name.trim(),
        email: editForm.email.trim().toLowerCase()
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }
      await http.put(`/users/${detail.user.id}`, payload);
      setMessage('User updated');
      await loadUsers();
      setSelectedUserId(detail.user.id);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user');
    } finally {
      setSaving(false);
    }
  };

  const deleteUser = async () => {
    if (!detail?.user) return;
    if (!window.confirm(`Delete ${detail.user.name}?`)) return;

    setSaving(true);
    setError('');
    setMessage('');
    try {
      await http.delete(`/users/${detail.user.id}`);
      setMessage('User deleted');
      setSelectedUserId('');
      setDetail(null);
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-6 shadow-glow">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Staff workspace</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Hello, {user?.name}</h1>
        <p className="mt-2 text-sm text-slate-600">
          Support assigned users and handle ticket conversations. Plans and billing stay with user accounts.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</p>
            <p className="mt-1 break-all text-sm font-semibold text-slate-900">{user?.email}</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned users</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.assigned}</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Permissions</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{permissions.length}</p>
          </div>
        </div>
      </section>

      <section className="glass rounded-3xl p-6 shadow-glow">
        <h2 className="text-lg font-bold text-slate-900">Your permissions</h2>
        {permissions.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {permissions.map((permission) => (
              <span key={permission} className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
                {permission}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">No permissions have been assigned yet.</p>
        )}
      </section>

      {canCreate ? <AddUserForm onSuccess={loadUsers} /> : null}

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="rounded-2xl bg-teal-50 px-4 py-3 text-sm text-teal-800">{message}</p> : null}

      {!canView ? (
        <section className="glass rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold text-slate-900">Assigned users</h2>
          <p className="mt-2 text-sm text-slate-600">You need users.view permission to see assigned users.</p>
        </section>
      ) : (
        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <article className="glass overflow-hidden rounded-3xl shadow-glow">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">Users under you</h2>
              <p className="mt-1 text-sm text-slate-600">Only users assigned by your admin appear here.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/80 text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Name</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Joined</th>
                    <th className="px-6 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td className="px-6 py-4" colSpan={4}>Loading...</td></tr>
                  ) : users.length === 0 ? (
                    <tr><td className="px-6 py-4" colSpan={4}>No users are assigned to you yet</td></tr>
                  ) : (
                    users.map((member) => (
                      <tr key={member.id} className="border-t border-slate-100">
                        <td className="px-6 py-3 font-medium text-slate-900">{member.name}</td>
                        <td className="px-6 py-3">{member.email}</td>
                        <td className="px-6 py-3">{formatDate(member.created_at)}</td>
                        <td className="px-6 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedUserId(member.id)}
                            className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </article>

          <aside className="glass rounded-3xl p-6 shadow-glow">
            <h2 className="text-lg font-bold text-slate-900">User detail</h2>
            {detailLoading ? (
              <p className="mt-4 text-sm text-slate-600">Loading detail...</p>
            ) : !detail?.user ? (
              <p className="mt-4 text-sm text-slate-600">Select a user to see details.</p>
            ) : (
              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Profile</p>
                  <h3 className="mt-1 text-xl font-black text-slate-900">{detail.user.name}</h3>
                  <p className="break-all text-sm text-slate-600">{detail.user.email}</p>
                  <p className="mt-1 text-xs text-slate-500">Joined {formatDate(detail.user.created_at)}</p>
                </div>

                {canEdit ? (
                  <form onSubmit={updateUser} className="space-y-3">
                    <input
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                      value={editForm.name}
                      onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))}
                      required
                    />
                    <input
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                      value={editForm.email}
                      onChange={(event) => setEditForm((current) => ({ ...current, email: event.target.value }))}
                      type="email"
                      required
                    />
                    <input
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
                      placeholder="New password (optional)"
                      value={editForm.password}
                      onChange={(event) => setEditForm((current) => ({ ...current, password: event.target.value }))}
                      type="password"
                      minLength={6}
                    />
                    <button type="submit" disabled={saving} className="w-full rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                      {saving ? 'Saving...' : 'Update user'}
                    </button>
                  </form>
                ) : null}

                {canDelete ? (
                  <button type="button" onClick={deleteUser} disabled={saving} className="w-full rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-60">
                    Delete user
                  </button>
                ) : null}

                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Support scope</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Staff support does not show plan purchases or billing. Users manage plans and billing from their own account.
                  </p>
                </div>
              </div>
            )}
          </aside>
        </section>
      )}
    </div>
  );
}
