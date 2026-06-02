import { useCallback, useEffect, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';
import AddUserForm from '../components/AddUserForm';

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString();
}

export default function Users() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const canAssignStaff = user?.role === 'admin' || user?.role === 'super_admin';

  const loadUsers = useCallback(() => {
    setLoading(true);
    http
      .get('/users')
      .then((res) => setUsers(res.data.users || []))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const loadStaff = useCallback(() => {
    if (!canAssignStaff) {
      setStaff([]);
      return;
    }

    http
      .get('/staff')
      .then((res) => setStaff(res.data.staff || []))
      .catch(() => setStaff([]));
  }, [canAssignStaff]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const assignStaff = async (memberId, staffId) => {
    setError('');
    setMessage('');
    try {
      await http.patch(`/users/${memberId}/assign-staff`, { assigned_staff_id: staffId || null });
      setMessage('Staff assignment updated');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not assign staff');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">Platform</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">All users</h1>
        <p className="mt-2 text-sm text-slate-600">
          {user?.role === 'super_admin'
            ? 'Every non-staff account on the entire SaaS platform.'
            : 'Only admin and user accounts in your organization. Assign users to staff from this table.'}
        </p>
        {user?.organization_id ? (
          <p className="mt-2 rounded-2xl bg-slate-100 px-4 py-2 text-xs font-mono text-slate-700">
            Organization ID: {user.organization_id}
          </p>
        ) : null}
      </div>

      {user?.role === 'admin' ? <AddUserForm onSuccess={loadUsers} /> : null}
      {message ? <p className="rounded-2xl bg-teal-50 px-4 py-3 text-sm text-teal-800">{message}</p> : null}
      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <div className="glass overflow-hidden rounded-3xl shadow-glow">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-white/80 text-slate-500">
              <tr>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Organization</th>
                <th className="px-6 py-4">Staff owner</th>
                <th className="px-6 py-4">Joined</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-6 py-4" colSpan={6}>Loading...</td></tr>
              ) : users.length === 0 ? (
                <tr><td className="px-6 py-4" colSpan={6}>No users in your organization yet</td></tr>
              ) : (
                users.map((member) => (
                  <tr key={member.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-6 py-4 font-medium text-slate-900">{member.name}</td>
                    <td className="px-6 py-4">{member.email}</td>
                    <td className="px-6 py-4">
                      <span className="rounded-full bg-slate-900 px-2 py-1 text-xs font-semibold text-white">
                        {member.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">{member.organization_id || '-'}</td>
                    <td className="px-6 py-4">
                      {canAssignStaff && member.role === 'user' ? (
                        <select
                          className="min-w-52 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          value={member.assigned_staff_id || ''}
                          onChange={(event) => assignStaff(member.id, event.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {staff.map((staffMember) => (
                            <option key={staffMember.id} value={staffMember.id}>
                              {staffMember.full_name || staffMember.name} ({staffMember.email})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {member.assigned_staff?.name || '-'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">{formatDate(member.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
