export default function Team() {
  const members = [
    { name: 'Aarav', role: 'Admin', status: 'Active' },
    { name: 'Maya', role: 'User', status: 'Active' },
    { name: 'Kabir', role: 'User', status: 'Invited' }
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">Team</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Company users</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {members.map((member) => (
          <article key={member.name} className="glass rounded-3xl p-6 shadow-glow">
            <h2 className="text-xl font-bold text-slate-900">{member.name}</h2>
            <p className="mt-2 text-sm text-slate-600">{member.role}</p>
            <p className="mt-4 inline-flex rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">{member.status}</p>
          </article>
        ))}
      </div>
    </div>
  );
}