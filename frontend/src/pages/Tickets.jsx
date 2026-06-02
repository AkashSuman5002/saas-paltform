import { useCallback, useEffect, useMemo, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleString();
}

export default function Tickets() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [creating, setCreating] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [form, setForm] = useState({ subject: '', priority: 'normal', body: '' });

  const permissions = user?.permissions || [];
  const isUser = user?.role === 'user';
  const isStaff = user?.role === 'staff';
  const canView = isUser || permissions.includes('tickets.view');
  const canReply = isUser || permissions.includes('tickets.reply');
  const canClose = isUser || permissions.includes('tickets.close');

  const loadTickets = useCallback(() => {
    if (!canView) {
      setTickets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    http
      .get('/tickets')
      .then((res) => {
        const rows = res.data.tickets || [];
        setTickets(rows);
        setSelectedId((current) => current || rows[0]?.id || '');
      })
      .catch((err) => {
        setTickets([]);
        setError(err.response?.data?.message || 'Could not load tickets');
      })
      .finally(() => setLoading(false));
  }, [canView]);

  const loadTicketDetail = useCallback((ticketId, quiet = false) => {
    if (!ticketId || !canView) {
      setSelected(null);
      return;
    }
    if (!quiet) setDetailLoading(true);
    http
      .get(`/tickets/${ticketId}`)
      .then((res) => setSelected(res.data.ticket))
      .catch((err) => {
        if (!quiet) setError(err.response?.data?.message || 'Could not load ticket');
        setSelected(null);
      })
      .finally(() => {
        if (!quiet) setDetailLoading(false);
      });
  }, [canView]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (selectedId) {
      loadTicketDetail(selectedId);
    }
  }, [loadTicketDetail, selectedId]);

  useEffect(() => {
    if (!selectedId) return undefined;
    const timer = setInterval(() => loadTicketDetail(selectedId, true), 4000);
    return () => clearInterval(timer);
  }, [loadTicketDetail, selectedId]);

  const stats = useMemo(() => ({
    total: tickets.length,
    pending: tickets.filter((ticket) => ticket.status === 'pending').length,
    accepted: tickets.filter((ticket) => ticket.status === 'accepted').length,
    closed: tickets.filter((ticket) => ticket.status === 'closed').length
  }), [tickets]);

  const createTicket = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setCreating(true);
    try {
      const res = await http.post('/tickets', form);
      setMessage('Ticket raised successfully! Waiting for staff to accept.');
      setForm({ subject: '', priority: 'normal', body: '' });
      await loadTickets();
      setSelectedId(res.data.ticket.id);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not raise ticket');
    } finally {
      setCreating(false);
    }
  };

  const acceptTicket = async () => {
    if (!selected?.id) return;
    setError('');
    setAccepting(true);
    try {
      const res = await http.post(`/tickets/${selected.id}/accept`);
      setSelected(res.data.ticket);
      setMessage('Ticket accepted! You can now reply to the user.');
      loadTickets();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not accept ticket');
    } finally {
      setAccepting(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selected?.id || !reply.trim()) return;
    setError('');
    try {
      const res = await http.post(`/tickets/${selected.id}/messages`, { body: reply });
      setSelected(res.data.ticket);
      setReply('');
      loadTickets();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send message');
    }
  };

  const updateStatus = async (status) => {
    if (!selected?.id) return;
    setError('');
    try {
      const res = await http.patch(`/tickets/${selected.id}/status`, { status });
      setSelected(res.data.ticket);
      loadTickets();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update ticket');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-amber-50 text-amber-800';
      case 'accepted':
        return 'bg-teal-50 text-teal-800';
      case 'closed':
        return 'bg-slate-100 text-slate-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-6 shadow-glow">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Support</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Tickets & live chat</h1>
        <p className="mt-2 text-sm text-slate-600">
          {isUser ? 'Raise a support ticket and chat with staff once accepted.' : 'View and respond to user tickets.'}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white p-4"><p className="text-xs text-slate-500">Total</p><p className="text-2xl font-black">{stats.total}</p></div>
          <div className="rounded-2xl bg-white p-4"><p className="text-xs text-slate-500">Pending</p><p className="text-2xl font-black text-amber-700">{stats.pending}</p></div>
          <div className="rounded-2xl bg-white p-4"><p className="text-xs text-slate-500">Accepted</p><p className="text-2xl font-black text-teal-700">{stats.accepted}</p></div>
          <div className="rounded-2xl bg-white p-4"><p className="text-xs text-slate-500">Closed</p><p className="text-2xl font-black text-slate-700">{stats.closed}</p></div>
        </div>
      </section>

      {isUser ? (
        <section className="glass rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold text-slate-900">Raise a ticket</h2>
          <form onSubmit={createTicket} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Subject" value={form.subject} onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))} required />
            <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
            <textarea className="min-h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm sm:col-span-2" placeholder="Describe your problem" value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} required />
            <button type="submit" disabled={creating} className="rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">
              {creating ? 'Raising ticket...' : 'Raise ticket'}
            </button>
          </form>
        </section>
      ) : null}

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="rounded-2xl bg-teal-50 px-4 py-3 text-sm text-teal-800">{message}</p> : null}

      {!canView ? (
        <section className="glass rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold text-slate-900">Tickets</h2>
          <p className="mt-2 text-sm text-slate-600">You need tickets.view permission to see support tickets.</p>
        </section>
      ) : (
        <section className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
          <article className="glass overflow-hidden rounded-3xl shadow-glow">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-lg font-bold text-slate-900">Ticket list</h2>
              <p className="mt-1 text-xs text-slate-500">Click on a ticket to open the chat</p>
            </div>
            <div className="overflow-y-auto" style={{ maxHeight: '620px' }}>
              {loading ? (
                <p className="p-5 text-sm text-slate-600">Loading tickets...</p>
              ) : tickets.length === 0 ? (
                <p className="p-5 text-sm text-slate-600">No tickets yet.</p>
              ) : tickets.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => setSelectedId(ticket.id)}
                  className={`block w-full border-b border-slate-100 px-5 py-4 text-left transition hover:bg-white ${selectedId === ticket.id ? 'bg-white' : ''}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-slate-900 line-clamp-1">{ticket.subject}</p>
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap ${getStatusColor(ticket.status)}`}>
                      {ticket.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Priority: {ticket.priority} · {formatDate(ticket.created_at)}
                  </p>
                  {ticket.user && (
                    <p className="mt-1 text-xs text-slate-600">{ticket.user.name}</p>
                  )}
                </button>
              ))}
            </div>
          </article>

          <article className="glass rounded-3xl p-6 shadow-glow">
            {detailLoading ? (
              <p className="text-sm text-slate-600">Loading conversation...</p>
            ) : !selected ? (
              <div className="flex items-center justify-center" style={{ minHeight: '560px' }}>
                <div className="text-center">
                  <svg className="mx-auto h-16 w-16 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <p className="mt-4 text-sm text-slate-600">Select a ticket to open the chat</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col" style={{ minHeight: '560px' }}>
                <div className="border-b border-slate-200 pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-black text-slate-900">{selected.subject}</h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {selected.user?.name || 'User'} · Priority: {selected.priority}
                      </p>
                      {selected.assigned_staff && (
                        <p className="mt-1 text-xs text-slate-500">
                          Assigned to: {selected.assigned_staff.name}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <span className={`rounded-full px-3 py-1 text-sm font-semibold ${getStatusColor(selected.status)}`}>
                        {selected.status}
                      </span>
                      {canClose && selected.status !== 'pending' ? (
                        <button type="button" onClick={() => updateStatus(selected.status === 'closed' ? 'accepted' : 'closed')} className="rounded-full bg-slate-900 px-3 py-1 text-sm font-semibold text-white">
                          {selected.status === 'closed' ? 'Reopen' : 'Close'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                {selected.status === 'pending' && isStaff ? (
                  <div className="my-4">
                    <div className="rounded-2xl bg-amber-50 p-4">
                      <p className="text-sm text-amber-800 mb-3">This ticket is pending acceptance. Accept it to start chatting with the user.</p>
                      <button 
                        type="button" 
                        onClick={acceptTicket} 
                        disabled={accepting}
                        className="rounded-2xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {accepting ? 'Accepting...' : 'Accept Ticket'}
                      </button>
                    </div>
                  </div>
                ) : selected.status === 'pending' && isUser ? (
                  <div className="my-4">
                    <div className="rounded-2xl bg-amber-50 p-4">
                      <p className="text-sm text-amber-800">Your ticket is pending. Please wait for staff to accept it before you can chat.</p>
                    </div>
                  </div>
                ) : null}

                <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
                  {(selected.messages || []).map((item) => {
                    const mine = item.sender_id === user?.id;
                    return (
                      <div key={item.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${mine ? 'bg-teal-600 text-white' : 'bg-white text-slate-800'}`}>
                          <p className="text-xs font-semibold opacity-80">{item.sender_name} · {item.sender_role}</p>
                          <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
                          <p className="mt-2 text-[11px] opacity-70">{formatDate(item.created_at)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selected.status === 'closed' ? (
                  <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-600">This ticket is closed.</p>
                ) : selected.status === 'pending' ? (
                  <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {isUser ? 'Waiting for staff to accept this ticket...' : 'Accept this ticket to start chatting.'}
                  </p>
                ) : canReply ? (
                  <form onSubmit={sendReply} className="flex gap-2">
                    <input className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Type a reply" value={reply} onChange={(event) => setReply(event.target.value)} required />
                    <button type="submit" className="rounded-2xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white">Send</button>
                  </form>
                ) : (
                  <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">You need tickets.reply permission to chat.</p>
                )}
              </div>
            )}
          </article>
        </section>
      )}
    </div>
  );
}
