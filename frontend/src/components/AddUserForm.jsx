import { useState } from 'react';
import http from '../api/http';

export default function AddUserForm({ onSuccess }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    setForm((current) => ({ ...current, [field]: e.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const response = await http.post('/users', form);
      setSuccess(response.data.message || 'User added successfully');
      setForm({ name: '', email: '', password: '' });
      onSuccess?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="glass rounded-3xl p-6 shadow-glow">
      <h2 className="text-lg font-bold text-slate-900">Add user to your company</h2>
      <p className="mt-1 text-sm text-slate-600">
        New users join your organization and can buy plans. They appear on your dashboard right away.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder="Full name"
          value={form.name}
          onChange={update('name')}
          required
        />
        <input
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder="Email"
          type="email"
          value={form.email}
          onChange={update('email')}
          required
        />
        <input
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm sm:col-span-2"
          placeholder="Temporary password"
          type="password"
          value={form.password}
          onChange={update('password')}
          minLength={6}
          required
        />
        <button
          type="submit"
          disabled={submitting}
          className="rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-500 disabled:opacity-60 sm:col-span-2"
        >
          {submitting ? 'Adding user...' : 'Add user'}
        </button>
      </form>

      {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {success ? <p className="mt-3 rounded-2xl bg-teal-50 px-3 py-2 text-sm text-teal-800">{success}</p> : null}
    </article>
  );
}
