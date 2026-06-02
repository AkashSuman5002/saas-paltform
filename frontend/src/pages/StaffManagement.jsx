import { useCallback, useEffect, useMemo, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

const STAFF_PERMISSIONS = [
  'users.view',
  'users.create',
  'users.edit',
  'users.delete',
  'tickets.view',
  'tickets.reply',
  'tickets.close',
  'billing.view',
  'billing.manage',
  'invoices.view',
  'reports.view',
  'analytics.view',
  'settings.view',
  'settings.edit'
];

const emptyForm = {
  full_name: '',
  email: '',
  password: '',
  status: 'active',
  permissions: [],
  organization_id: ''
};

export default function StaffManagement() {
  const { user } = useAuth();
  const [staff, setStaff] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState({ search: '', status: 'all', permission: '' });

  const isSuperAdmin = user?.role === 'super_admin';

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      if (filters.search.trim()) query.set('search', filters.search.trim());
      if (filters.status !== 'all') query.set('status', filters.status);
      if (filters.permission) query.set('permission', filters.permission);
      const response = await http.get(`/staff${query.toString() ? `?${query.toString()}` : ''}`);
      setStaff(response.data.staff || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load staff members');
      setStaff([]);
    } finally {
      setLoading(false);
    }
  }, [filters.permission, filters.search, filters.status]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    http
      .get('/organizations/join-options')
      .then((res) => setOrganizations(res.data.options || []))
      .catch(() => setOrganizations([]));
  }, [isSuperAdmin]);

  const stats = useMemo(() => {
    const total = staff.length;
    const active = staff.filter((item) => item.status !== 'inactive').length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [staff]);

  const resetForm = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      organization_id: isSuperAdmin ? '' : user?.organization_id || ''
    });
  };

  useEffect(() => {
    resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, user?.organization_id]);

  const updateForm = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const togglePermission = (permission) => {
    setForm((prev) => {
      const exists = prev.permissions.includes(permission);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((item) => item !== permission)
          : [...prev.permissions, permission]
      };
    });
  };

  const startEdit = (member) => {
    setEditing(member.id);
    setForm({
      full_name: member.full_name || '',
      email: member.email || '',
      password: '',
      status: member.status || 'active',
      permissions: member.permissions || [],
      organization_id: member.organization_id || ''
    });
    setSuccess('');
    setError('');
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        status: form.status,
        permissions: form.permissions
      };

      if (!editing || form.password.trim()) {
        payload.password = form.password;
      }

      if (isSuperAdmin) {
        payload.organization_id = form.organization_id;
      }

      if (editing) {
        await http.put(`/staff/${editing}`, payload);
        setSuccess('Staff member updated');
      } else {
        await http.post('/staff', payload);
        setSuccess('Staff member created');
      }

      resetForm();
      await loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save staff member');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (member) => {
    const nextStatus = member.status === 'inactive' ? 'active' : 'inactive';
    try {
      await http.patch(`/staff/${member.id}/status`, { status: nextStatus });
      setSuccess(`Staff ${nextStatus}`);
      await loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update status');
    }
  };

  const removeStaff = async (member) => {
    if (!window.confirm(`Delete staff member ${member.full_name}?`)) return;
    try {
      await http.delete(`/staff/${member.id}`);
      setSuccess('Staff deleted');
      await loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete staff member');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">Admin dashboard</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Staff management</h1>
        <p className="mt-2 text-sm text-slate-600">
          Staff accounts are managed separately from normal users.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="glass rounded-3xl p-4 shadow-glow"><p className="text-sm text-slate-500">Total staff</p><p className="text-2xl font-black">{stats.total}</p></article>
        <article className="glass rounded-3xl p-4 shadow-glow"><p className="text-sm text-slate-500">Active</p><p className="text-2xl font-black text-teal-700">{stats.active}</p></article>
        <article className="glass rounded-3xl p-4 shadow-glow"><p className="text-sm text-slate-500">Inactive</p><p className="text-2xl font-black text-amber-700">{stats.inactive}</p></article>
      </section>

      <section className="glass rounded-3xl p-6 shadow-glow">
        <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit staff member' : 'Add new staff member'}</h2>
        <form onSubmit={submitForm} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Full name" value={form.full_name} onChange={updateForm('full_name')} required />
          <input className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Email" type="email" value={form.email} onChange={updateForm('email')} required />
          <input className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder={editing ? 'New password (optional)' : 'Password'} type="password" value={form.password} onChange={updateForm('password')} minLength={6} required={!editing} />
          <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" value={form.status} onChange={updateForm('status')}>
            <option value="active">active</option>
            <option value="inactive">inactive</option>
          </select>

          {isSuperAdmin ? (
            <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm sm:col-span-2" value={form.organization_id} onChange={updateForm('organization_id')} required>
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org.organizationId} value={org.organizationId}>
                  {org.companyName} ({org.adminEmail})
                </option>
              ))}
            </select>
          ) : null}

          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Permissions</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {STAFF_PERMISSIONS.map((permission) => (
                <label key={permission} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={form.permissions.includes(permission)} onChange={() => togglePermission(permission)} />
                  <span>{permission}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-500 disabled:opacity-60">
              {saving ? 'Saving...' : editing ? 'Update staff' : 'Add staff'}
            </button>
            {editing ? (
              <button type="button" onClick={resetForm} className="rounded-2xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                Cancel edit
              </button>
            ) : null}
          </div>
        </form>
        {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        {success ? <p className="mt-3 rounded-2xl bg-teal-50 px-3 py-2 text-sm text-teal-800">{success}</p> : null}
      </section>

      <section className="glass rounded-3xl p-6 shadow-glow">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
            placeholder="Search by name or email"
            value={filters.search}
            onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
          />
          <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" value={filters.status} onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}>
            <option value="all">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" value={filters.permission} onChange={(event) => setFilters((prev) => ({ ...prev, permission: event.target.value }))}>
            <option value="">All permissions</option>
            {STAFF_PERMISSIONS.map((permission) => (
              <option key={permission} value={permission}>
                {permission}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="px-3 py-2">Full Name</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Permissions</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-3 py-3" colSpan={5}>Loading staff...</td></tr>
              ) : staff.length === 0 ? (
                <tr><td className="px-3 py-3" colSpan={5}>No staff members found</td></tr>
              ) : (
                staff.map((member) => (
                  <tr key={member.id} className="border-t border-slate-100">
                    <td className="px-3 py-3 font-medium text-slate-900">{member.full_name}</td>
                    <td className="px-3 py-3">{member.email}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${member.status === 'inactive' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'}`}>
                        {member.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">{(member.permissions || []).join(', ') || '—'}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => startEdit(member)} className="rounded-xl border border-slate-300 px-2 py-1 text-xs font-semibold">Edit</button>
                        <button type="button" onClick={() => toggleStatus(member)} className="rounded-xl border border-slate-300 px-2 py-1 text-xs font-semibold">
                          {member.status === 'inactive' ? 'Activate' : 'Deactivate'}
                        </button>
                        <button type="button" onClick={() => removeStaff(member)} className="rounded-xl bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
