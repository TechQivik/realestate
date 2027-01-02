import { useEffect, useState } from 'react';
import { Place } from './extra.jsx';
import { price } from './search.jsx';
import { Logo } from './site.jsx';
import { Leads, Visits } from './leads.jsx';
import './admin.css';
const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const load = () => { try { return JSON.parse(localStorage.getItem('admin')); } catch { return null; } };
const date = d => d ? new Date(d).toLocaleDateString('en-IN') : 'No plan';
const dateValue = d => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const Badge = ({ ok, children }) => <span className={ok ? 'badge ok' : 'badge'}>{children}</span>;
const Table = ({ head, children }) => <div className="card scroll"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;

export function Admin() {
  const [me, setMe] = useState(load), [page, setPage] = useState('Dashboard'), [msg, setMsg] = useState('');
  const [data, setData] = useState({ leads: [], props: [], pending: [], users: [] });
  const boss = me?.role === 'superadmin';
  const superRoute = location.pathname.replace(/\/$/, '') === '/superadmin';
  const portal = superRoute ? 'superadmin' : 'admin';
  const [dates, setDates] = useState({}), [openLead, setOpenLead] = useState(null), [samplesBusy, setSamplesBusy] = useState(false);
  const keep = v => { setMe(v); setPage('Dashboard'); setMsg(''); setOpenLead(null); try { localStorage.setItem('admin', JSON.stringify(v)); } catch {} };
  useEffect(() => { if (me && boss !== superRoute) { setMe(null); try { localStorage.removeItem('admin'); } catch {} } }, [me, boss, superRoute]);
  async function call(path, method = 'GET', body) {
    try {
      const r = await fetch(API_URL + path, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...(me && { Authorization: `Bearer ${me.token}` }) } });
      const d = await r.json();
      if (d.error || d.message) setMsg(d.error || d.message || d.answer);
      if (me && (r.status === 401 || (r.status === 403 && /expired|disabled/.test(d.error)))) keep(null);
      return r.ok ? d : null;
    } catch { setMsg('Server is not ready yet'); return null; }
  }
  const refresh = async () => {
    const [leads, props, pending, users] = await Promise.all(['/enquiries', '/mine', '/pending', '/accounts'].map(p => call(p)));
    if (leads && props && pending && users) setData({ leads, props, pending, users });
  };
  useEffect(() => { if (!me) return; refresh(); const t = setInterval(refresh, 10000); return () => clearInterval(t); }, [me]);
  const submit = fn => e => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.target)), e.target); };
  const act = async (path, method, body) => { if (await call(path, method, body)) refresh(); };

  const changeSamples = async (method, working) => {
    setSamplesBusy(true); setMsg(working);
    try { await act('/samples', method); } finally { setSamplesBusy(false); }
  };

  if (!me || (boss !== superRoute)) return <div className="signin"><aside><Logo href="/" /><p>{superRoute ? 'Manage partner businesses and subscription access.' : 'Manage properties, enquiries and your customer community.'}</p></aside>
    <form onSubmit={submit(async v => { const d = await call('/login', 'POST', { ...v, portal }); if (d) keep(d); })}>
      <p className="eyebrow">TechQivik workspace</p><h2>{superRoute ? 'Superadmin sign in' : 'Admin sign in'}</h2><p className="error">{msg}</p><label>Email<input name="email" type="email" required /></label><label>Password<input name="password" type="password" required /></label>
      <button>Sign in</button><a href="/">← Back to website</a></form></div>;

  const { leads, props, pending, users } = data;
  const visibleProperties = [...new Map([...props, ...pending].map(property => [property._id, property])).values()];
  const sampleCount = props.filter(property => property.sample).length;
  const pages = ['Dashboard', 'Enquiries', 'Visits', 'Properties', 'Add property', ...(boss ? ['Admins'] : []), 'Subscribers', 'Security'];
  const people = users.filter(u => u.role === (page === 'Admins' ? 'admin' : 'user'));
  const enquiries = rows => <Table head={['Property', 'Email', 'Mobile']}>{rows.map(l => <tr key={l._id}><td>{l.property?.title}</td><td>{l.email}</td><td><a href={`tel:${l.phone}`}>{l.phone}</a></td></tr>)}</Table>;

  return <div className="shell">
    <aside><Logo href="/" />{pages.map(p => <button key={p} className={p === page ? 'on' : ''} onClick={() => { setPage(p); setMsg(''); setOpenLead(null); }}>{p}{p === 'Enquiries' && <em>{leads.length}</em>}</button>)}
      <a href="/">View website</a><button onClick={() => keep(null)}>Log out</button></aside>
    <section>
      <header><h1>{page}</h1><span>{boss ? 'Superadmin' : 'Business admin'} · {me.email}{!boss && me.until && ` · Active through ${date(me.until)}`}</span></header>
      {msg && <p className="note" role="status">{msg}</p>}
      {page === 'Dashboard' && <><div className="stats">{[['Enquiries', leads.length], ['Properties', props.length], ['Pending', pending.length], [boss ? 'Admins' : 'Subscribers', users.filter(u => u.role === (boss ? 'admin' : 'user')).length]].map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div><h3>Recent enquiries</h3>{enquiries(leads.slice(0, 5))}</>}
      {page === 'Enquiries' && <Leads call={call} openId={openLead} setOpenId={id => { setOpenLead(id); setMsg(''); }} onChange={refresh} />}
      {page === 'Visits' && <Visits call={call} openLead={id => { setOpenLead(id); setMsg(''); setPage('Enquiries'); }} />}
      {page === 'Properties' && <>{boss && <><p className="fraud-scope">Checks pending listings for duplicate titles and unusual prices. It does not verify ownership or photos; review flagged listings manually.</p><button onClick={async () => { const d = await call('/fraud'); if (d) setMsg(d.answer); }}>Scan pending listings</button>
          <div className="card samples"><div><h3>Sample properties</h3><p>{sampleCount ? `${sampleCount} samples are on the website. Visitors see them marked as samples and cannot enquire about them.` : 'Fill Buy, Rent, Plots and Commercial with made-up properties that have photos and a 360° view. Each one is marked as a sample. Your real listings do not change.'}</p></div>
            {sampleCount ? <button className="danger" disabled={samplesBusy} onClick={() => changeSamples('DELETE', 'Removing the samples…')}>Remove sample properties</button>
              : <button disabled={samplesBusy} onClick={() => changeSamples('POST', 'Adding the samples. This takes about a minute…')}>Add sample properties</button>}</div></>}
        {!pending.length && <p>No pending properties need review.</p>}
        <Table head={['Title', 'Locality', 'Price', 'Status', 'Actions']}>{visibleProperties.map(p => <tr key={p._id}><td>{p.title}</td><td>{p.area}</td><td>{price(p)}</td><td><Badge ok={p.status === 'approved'}>{p.status}</Badge></td><td>
          {p.status === 'pending' && <><button onClick={() => act('/properties/' + p._id, 'PATCH', { approve: true, updatedAt: p.updatedAt })}>Approve</button> <button onClick={() => { const reason = prompt('Why is this listing not approved? The owner will see this.'); if (reason !== null) act('/properties/' + p._id, 'PATCH', { approve: false, reason, updatedAt: p.updatedAt }); }}>Reject</button> </>}
          <button className="danger" onClick={e => e.target.textContent === 'Confirm' ? act('/properties/' + p._id, 'DELETE') : (e.target.textContent = 'Confirm')}>Delete</button></td></tr>)}</Table></>}
      {page === 'Add property' && <form className="card grid2" onSubmit={submit(async (v, f) => { if (await call('/properties', 'POST', v)) { f.reset(); refresh(); } })}>
        <input name="title" placeholder="Title" required /><Place name="area" required />
        <select name="listing"><option>Sale</option><option>Rent</option></select><select name="type">{['Flat', 'House/Villa', 'Plot', 'Commercial'].map(t => <option key={t}>{t}</option>)}</select>
        <input name="bhk" type="number" min="0" placeholder="Bedrooms" /><input name="price" type="number" min="1" placeholder="Sale: lakhs / Rent: rupees" required /><button>Publish property</button></form>}
      {page === 'Admins' && <><p>Create a business admin login. Share the temporary password with that admin privately; they can change it from Security after signing in.</p><form className="card grid2" onSubmit={submit(async (v, f) => { if (await call('/admins', 'POST', v)) { f.reset(); refresh(); } })}>
        <input name="name" placeholder="Business name" required /><input name="email" type="email" placeholder="Email" required /><input name="password" type="password" minLength="12" autoComplete="new-password" placeholder="Temporary password (12+ characters)" required />
        <select name="months"><option value="1">1 month</option><option value="6">6 months</option><option value="12">12 months</option></select><button>Create admin</button></form></>}
      {(page === 'Admins' || page === 'Subscribers') && <Table head={['Account', 'Valid until', 'Status', 'Actions']}>{people.map(u => { const on = !u.disabled && u.until && new Date(u.until) > new Date(); return <tr key={u._id}><td>{u.name && <b>{u.name} </b>}{u.email}</td><td>{date(u.until)}{boss && u.role === 'admin' && <input aria-label={`Subscription end date for ${u.email}`} className="date-field" type="date" value={dates[u._id] ?? dateValue(u.until)} onChange={e => setDates(d => ({ ...d, [u._id]: e.target.value }))} />}</td><td><Badge ok={on}>{u.disabled ? 'Disabled' : on ? 'Active' : 'Expired'}</Badge></td><td>
        {boss && u.role === 'admin' && <button onClick={() => act('/accounts/' + u._id, 'PATCH', { until: dates[u._id] ?? dateValue(u.until) })}>Save date</button>} {[1, 12].map(m => <button key={m} onClick={() => act('/accounts/' + u._id, 'PATCH', { months: m })}>+{m} mo</button>)} {boss && <button className="danger" onClick={() => act('/accounts/' + u._id, 'PATCH', { disabled: !u.disabled })}>{u.disabled ? 'Enable' : 'Disable'}</button>}</td></tr>; })}</Table>}
      {page === 'Security' && <><p>Change your sign-in password. Use at least 12 characters and do not reuse another site's password.</p><form className="card grid2" onSubmit={submit(async (v, f) => {
        const result = await call('/password', 'POST', v);
        if (result) { keep(null); setMsg('Password changed. Sign in again with your new password.'); }
      })}>
        <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
        <label>New password<input name="newPassword" type="password" minLength="12" autoComplete="new-password" required /></label>
        <button>Change password</button>
      </form></>}
    </section>
  </div>;
}
