import { useEffect, useState } from 'react';
import './leads.css';

const STAGES = { NEW: 'New', CONTACTED: 'Contacted', QUALIFIED: 'Qualified', VISIT_SCHEDULED: 'Visit scheduled', VISIT_COMPLETED: 'Visit completed', NEGOTIATION: 'Negotiation', BOOKING: 'Booking', WON: 'Won', LOST: 'Lost', NURTURE: 'Nurture', SPAM: 'Spam' };
const VISITS = { REQUESTED: 'Requested by buyer', CONFIRMED: 'Confirmed', RESCHEDULE_REQUESTED: 'New time proposed', CANCELLED: 'Cancelled', COMPLETED: 'Completed', NO_SHOW: 'Did not attend' };
const OPEN = ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_REQUESTED'];
// Visit times are always shown in India time, whatever the device is set to.
const zone = { timeZone: 'Asia/Kolkata' };
const onDate = d => new Date(d).toLocaleDateString('en-IN', { ...zone, dateStyle: 'medium' });
const atTime = d => new Date(d).toLocaleTimeString('en-IN', { ...zone, timeStyle: 'short' });
const when = d => `${onDate(d)}, ${atTime(d)}`;
const isoDay = (ahead = 0) => new Date(Date.now() + 5.5 * 3600000 + ahead * 86400000).toISOString().slice(0, 10);
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const Stage = ({ stage }) => <span className={`stage stage-${stage.toLowerCase()}`}>{STAGES[stage]}</span>;

function SlotForm({ call, lead, label, onPick, onCancel }) {
  const [date, setDate] = useState(isoDay(1)), [slots, setSlots] = useState(null), [startAt, setStartAt] = useState('');
  useEffect(() => {
    let current = true;
    setSlots(null); setStartAt('');
    if (date) call(`/visit-slots?lead=${lead}&date=${date}`).then(d => current && setSlots(d?.slots ?? []));
    return () => { current = false; };
  }, [date, lead]);
  return <form className="lead-form" onSubmit={e => { e.preventDefault(); onPick(startAt); }}>
    <label>Visit date<input type="date" required min={isoDay()} max={isoDay(59)} value={date} onChange={e => setDate(e.target.value)} /></label>
    <label>Time (India)<select required value={startAt} onChange={e => setStartAt(e.target.value)}><option value="">{slots === null ? 'Loading times' : slots.length ? 'Choose a time' : 'No free times this day'}</option>{(slots ?? []).map(s => <option key={s.startAt} value={s.startAt}>{atTime(s.startAt)} to {atTime(s.endAt)}</option>)}</select></label>
    <div><button>{label}</button>{onCancel && <button type="button" className="ghost" onClick={onCancel}>Back</button>}</div>
  </form>;
}

function OpenVisit({ call, visit, act }) {
  const [mode, setMode] = useState('');
  const started = new Date(visit.startAt) <= new Date(), ours = visit.status === 'RESCHEDULE_REQUESTED' && visit.proposedBy === 'BUSINESS';
  const patch = body => act('/visits/' + visit._id, 'PATCH', body);
  return <>
    <p className="visit-time"><b>{when(visit.startAt)}</b> <span className={visit.status === 'CONFIRMED' ? 'badge ok' : 'badge'}>{VISITS[visit.status]}{visit.status === 'RESCHEDULE_REQUESTED' && ` by ${ours ? 'you' : 'buyer'}`}</span></p>
    {ours && <p className="hint">Waiting for the buyer. Confirm only after the buyer has agreed to this time.</p>}
    {visit.status !== 'CONFIRMED' && started && <p className="hint">This time has passed. Propose a new time or cancel the visit.</p>}
    {!mode && <div className="lead-actions">
      {visit.status !== 'CONFIRMED' && !started && <button onClick={() => patch({ status: 'CONFIRMED', ...(ours && { buyerAgreed: true }) })}>{ours ? 'Buyer agreed, confirm' : 'Confirm visit'}</button>}
      {visit.status === 'CONFIRMED' && started && <><button onClick={() => setMode('done')}>Record outcome</button><button className="ghost" onClick={() => patch({ status: 'NO_SHOW' })}>Did not attend</button></>}
      <button className="ghost" onClick={() => setMode('move')}>Propose new time</button><button className="danger" onClick={() => setMode('cancel')}>Cancel visit</button></div>}
    {mode === 'move' && <SlotForm call={call} lead={visit.lead} label="Propose this time" onPick={startAt => patch({ status: 'RESCHEDULE_REQUESTED', startAt })} onCancel={() => setMode('')} />}
    {mode === 'cancel' && <form className="lead-form" onSubmit={e => patch({ status: 'CANCELLED', ...values(e) })}><label>Reason (the buyer can see this)<input name="reason" maxLength="1000" required /></label><div><button>Cancel this visit</button><button type="button" className="ghost" onClick={() => setMode('')}>Back</button></div></form>}
    {mode === 'done' && <form className="lead-form" onSubmit={e => patch({ status: 'COMPLETED', ...values(e) })}><label>Outcome (private to your business)<input name="outcome" maxLength="1000" required /></label><label>Next follow-up (optional)<input name="followUpAt" type="date" min={isoDay()} /></label><div><button>Save outcome</button><button type="button" className="ghost" onClick={() => setMode('')}>Back</button></div></form>}
  </>;
}

function Lead({ id, call, onBack, onChange }) {
  const [data, setData] = useState(null), [stage, setStage] = useState(''), [version, setVersion] = useState(0);
  const load = async () => { const d = await call('/leads/' + id); if (d) { setData(d); setStage(d.lead.stage); setVersion(v => v + 1); } };
  useEffect(() => { load(); }, [id]);
  // Reload after a refusal too: it usually means somebody else changed the lead first.
  const act = async (path, method, body) => { const d = await call(path, method, body); await load(); if (d) onChange(); return d; };
  if (!data) return <><button className="ghost" onClick={onBack}>← All enquiries</button><p>Loading enquiry…</p></>;
  const { lead, visits, activities } = data, open = visits.find(v => OPEN.includes(v.status)), past = visits.filter(v => v !== open);
  const available = Object.keys(STAGES).filter(s => s === lead.stage || (s !== 'VISIT_SCHEDULED' || open && open.status !== 'REQUESTED') && (s !== 'VISIT_COMPLETED' || visits.some(v => v.status === 'COMPLETED')));
  return <div className="lead">
    <button className="ghost" onClick={onBack}>← All enquiries</button>
    <div className="card lead-head"><div><h2>{lead.property?.title ?? 'Property removed'}</h2><p>{lead.email} · <a href={`tel:${lead.phone}`}>{lead.phone}</a></p><p className="hint">Received {when(lead.createdAt)}{lead.nextActionAt && ` · Follow up on ${onDate(lead.nextActionAt)}`}</p></div><Stage stage={lead.stage} /></div>
    <div className="lead-columns"><div>
      <div className="card"><h3>Stage</h3><form className="lead-form" onSubmit={e => { const f = e.target, { note } = values(e); act('/leads/' + id, 'PATCH', { stage, from: lead.stage, note }).then(d => d && f.reset()); }}>
        <label>Move to<select value={stage} onChange={e => setStage(e.target.value)}>{available.map(s => <option key={s} value={s}>{STAGES[s]}</option>)}</select></label><label>Note (optional)<input name="note" maxLength="1000" /></label><div><button disabled={stage === lead.stage}>Update stage</button></div></form>
        <p className="hint">Booking and completing a visit moves the stage automatically.</p></div>
      <div className="card"><h3>Site visit</h3>{open ? <OpenVisit key={version} call={call} visit={open} act={act} />
        : !lead.property ? <p>The property was removed, so a visit cannot be booked.</p>
        : ['LOST', 'SPAM'].includes(lead.stage) ? <p>This enquiry is closed. Move it to an open stage to book a visit.</p>
        : <><p>Agree a time with the buyer, then book it here.</p><SlotForm key={version} call={call} lead={id} label="Book visit" onPick={startAt => act('/visits', 'POST', { lead: id, startAt })} /></>}
        {past.map(v => <p className="past" key={v._id}><b>{when(v.startAt)}</b> · {VISITS[v.status]}{(v.outcome || v.reason) && <><br />{v.outcome || v.reason}</>}{v.rating && <><br />Buyer rating: {v.rating} out of 5{v.feedback && `, “${v.feedback}”`}</>}</p>)}</div>
      <div className="card"><h3>Follow-up</h3><form key={lead.nextActionAt} className="lead-form" onSubmit={e => act('/leads/' + id, 'PATCH', { nextActionAt: values(e).nextActionAt || null })}><label>Follow up on<input name="nextActionAt" type="date" defaultValue={lead.nextActionAt ? new Date(new Date(lead.nextActionAt).getTime() + 5.5 * 3600000).toISOString().slice(0, 10) : ''} /></label><div><button>Save date</button></div></form></div>
    </div><div className="card"><h3>History</h3>
      <form className="lead-form" onSubmit={e => { const f = e.target; act(`/leads/${id}/activities`, 'POST', values(e)).then(d => d && f.reset()); }}><label>Private note<textarea name="content" rows="2" maxLength="2000" required /></label><div><button>Add note</button></div></form>
      <ol className="timeline">{activities.map(a => <li key={a._id}><b>{a.type === 'STAGE' ? `${STAGES[a.from]} to ${STAGES[a.to]}` : a.type === 'NOTE' ? 'Note' : a.content}</b>{['STAGE', 'NOTE'].includes(a.type) && a.content && <p>{a.content}</p>}<small>{when(a.occurredAt)} · {a.actor}</small></li>)}
        <li><b>Enquiry received</b><small>{when(lead.createdAt)}</small></li></ol></div></div>
  </div>;
}

export function Leads({ call, openId, setOpenId, onChange }) {
  const [data, setData] = useState(null), [stage, setStage] = useState(''), [page, setPage] = useState(1);
  useEffect(() => {
    if (openId) return undefined;
    let current = true;
    const load = () => call(`/leads?page=${page}${stage && `&stage=${stage}`}`).then(d => { if (d && current) setData(d); });
    load(); const timer = setInterval(load, 15000);
    return () => { current = false; clearInterval(timer); };
  }, [openId, stage, page]);
  if (openId) return <Lead id={openId} call={call} onChange={onChange} onBack={() => setOpenId(null)} />;
  if (!data) return <p>Loading enquiries…</p>;
  const all = Object.values(data.counts).reduce((a, b) => a + b, 0), last = Math.max(1, Math.ceil(data.total / data.limit));
  const pick = s => { setStage(s); setPage(1); };
  return <>
    <div className="stage-filter" role="group" aria-label="Filter by stage">{[['', 'All', all], ...Object.entries(STAGES).map(([k, v]) => [k, v, data.counts[k]])].map(([k, v, count]) => <button key={k} aria-pressed={stage === k} className={stage === k ? 'on' : ''} onClick={() => pick(k)}>{v} <b>{count}</b></button>)}</div>
    {!data.leads.length ? <p>{stage ? 'No enquiries at this stage.' : 'No enquiries yet.'}</p> : <div className="card scroll"><table><thead><tr>{['Property', 'Contact', 'Stage', 'Next visit', 'Follow-up', ''].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{data.leads.map(l => <tr key={l._id}>
      <td>{l.property?.title ?? 'Property removed'}<br /><small>{onDate(l.createdAt)}</small></td><td>{l.email}<br /><a href={`tel:${l.phone}`}>{l.phone}</a></td><td><Stage stage={l.stage} /></td>
      <td>{l.visit ? <>{when(l.visit.startAt)}<br /><small>{VISITS[l.visit.status]}</small></> : 'None'}</td><td>{l.nextActionAt ? onDate(l.nextActionAt) : 'None'}</td><td><button onClick={() => setOpenId(l._id)}>Open</button></td></tr>)}</tbody></table></div>}
    {last > 1 && <div className="lead-actions"><button className="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {last}</span><button className="ghost" disabled={page >= last} onClick={() => setPage(page + 1)}>Next</button></div>}
  </>;
}

export function Visits({ call, openLead }) {
  const [visits, setVisits] = useState(null);
  useEffect(() => { const load = () => call('/visits').then(d => d && setVisits(d)); load(); const timer = setInterval(load, 15000); return () => clearInterval(timer); }, []);
  if (!visits) return <p>Loading visits…</p>;
  const rows = (title, list, empty) => <><h3>{title}</h3>{!list.length ? <p>{empty}</p> : <div className="card scroll"><table><thead><tr>{['When (India time)', 'Property', 'Contact', 'Status', ''].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{list.map(v => <tr key={v._id}>
    <td>{when(v.startAt)}</td><td>{v.property?.title ?? 'Property removed'}</td><td>{v.contact?.email}<br />{v.contact && <a href={`tel:${v.contact.phone}`}>{v.contact.phone}</a>}</td><td><span className={['CONFIRMED', 'COMPLETED'].includes(v.status) ? 'badge ok' : 'badge'}>{VISITS[v.status]}</span></td><td><button onClick={() => openLead(v.lead)}>Open</button></td></tr>)}</tbody></table></div>}</>;
  return <>{rows('Open visits', visits.filter(v => OPEN.includes(v.status)), 'No open visits. Open an enquiry to book one.')}{rows('Past visits', visits.filter(v => !OPEN.includes(v.status)).reverse(), 'No past visits yet.')}</>;
}
