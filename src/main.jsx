import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { X } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import './style.css';
import heroLarge from './assets/hero-1920.webp';
import heroSmall from './assets/hero-960.webp';
import { Tools } from './extra.jsx';
import { SearchBar } from './search.jsx';
import { Admin } from './admin.jsx';
import { PanoramaModal, PhotoLightbox } from './property-media.jsx';
import { PropertyCard, PropertyPage, nameOf } from './property.jsx';
import { PropertyForm } from './property-form.jsx';
import { MyListings } from './my-listings.jsx';
import { CityLinks, FeatureTiles, Logo, SellBanner, SiteFooter, SiteHeader, TourBanner } from './site.jsx';
const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

const money = l => l >= 100 ? `₹${(l / 100).toFixed(2)} Cr` : `₹${l} Lakh`;
const PAGE = 9;
const HEADINGS = { Buy: 'Properties for sale', Rent: 'Properties for rent', Plot: 'Plots for sale', Commercial: 'Commercial property' };
const ONLY = { saved: 'Shortlisted', viewed: 'Viewed', tours: 'Homes with a 360° tour' };
const NOTHING = { saved: 'You have not shortlisted a home yet. Tap the heart on a property to keep it here.', viewed: 'Homes you open appear here.', tours: 'No property has a 360° tour yet. Owners can add one when they list a home.' };
function App({ hash }) {
  const [user, setUser] = useState(() => stored('user', null)), [list, setList] = useState([]), [saved, setSaved] = useState(() => stored('saved', [])), [viewed, setViewed] = useState(() => stored('viewed', [])), [only, setOnly] = useState(null);
  const [modal, setModal] = useState(null), [toast, setToast] = useState(null), [rows, setRows] = useState([]);
  const [posting, setPosting] = useState(false), [listingsVersion, setListingsVersion] = useState(0), [lightbox, setLightbox] = useState(null), [panorama, setPanorama] = useState(null);
  const [sort, setSort] = useState('new'), [tab, setTab] = useState('Buy'), [heading, setHeading] = useState(HEADINGS.Buy);
  const [tool, setTool] = useState('AI search'), [target, setTarget] = useState(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const managing = hash === '#my-listings', propertyId = /^#property\/([a-f\d]{24})$/i.exec(hash)?.[1], home = !managing && !propertyId;
  const [limit, setLimit] = useState(PAGE), [everything, setEverything] = useState([]);
  // Opening a property and coming back returns to the same place in the list.
  const listPosition = useRef(0), cameFrom = useRef(propertyId);
  useEffect(() => {
    if (propertyId) scrollTo(0, 0);
    else if (home && cameFrom.current && listPosition.current) scrollTo(0, listPosition.current);
    cameFrom.current = propertyId;
  }, [propertyId, home]);
  useEffect(() => {
    if (!home) return undefined;
    const remember = () => { if (/^(#top)?$/.test(location.hash)) listPosition.current = scrollY; };
    addEventListener('scroll', remember, { passive: true });
    return () => removeEventListener('scroll', remember);
  }, [home]);
  // Sections exist only on the home page, so leave My listings first and scroll once the page is there.
  const goTo = id => { if (!home) location.hash = 'top'; setTarget({ id }); };
  useEffect(() => {
    if (!target || !home) return;
    const section = document.getElementById(target.id);
    section?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (target.id === 'top') document.querySelector('.finder input')?.focus({ preventScroll: true });
    setTarget(null);
  }, [target, home]);
  const note = (text, ok = true) => { setToast({ text, ok }); setTimeout(() => setToast(null), 3500); };

  useEffect(() => { try { localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('saved', JSON.stringify(saved)); localStorage.setItem('viewed', JSON.stringify(viewed)); } catch {} }, [user, saved, viewed]);

  async function call(path, method = 'GET', body) {
    try {
      const form = body instanceof FormData;
      const r = await fetch(API_URL + path, { method, body: form ? body : body && JSON.stringify(body),
        headers: { ...(!form && { 'Content-Type': 'application/json' }), ...(user && { Authorization: `Bearer ${user.token}` }) } });
      const d = await r.json();
      const message = d.error?.message || d.error || d.message;
      if (message) note(message, r.ok);
      if (r.status === 401 && user) setUser(null);
      if (r.status === 403 && /subscription expired/i.test(message || '')) setUser(current => current ? { ...current, subscriptionActive: false } : current);
      return r.ok ? d : null;
    } catch { note('Server is not ready yet. Try again shortly.', false); return null; }
  }
  // Saves first and submits second, so if submitting fails the work is kept as a draft.
  async function saveListing(listing, data, andSubmit) {
    setPosting(true);
    try {
      const saved = await call(listing ? `/mine/${listing._id}` : '/mine', listing ? 'PATCH' : 'POST', data);
      if (!saved) return;
      const done = !andSubmit || await call(`/mine/${saved.listing._id}/submit`, 'POST', { confirmAuthority: true });
      setListingsVersion(v => v + 1);
      setModal(done ? null : { type: 'post', listing: saved.listing });
      if (done) location.hash = 'my-listings';
    } finally { setPosting(false); }
  }
  const allowed = async () => {
    if (!user) return true;
    const status = await call('/session');
    if (!status) return false;
    setUser(current => current ? { ...current, ...status } : current);
    if (!status.subscriptionActive) note('Subscription expired. Please ask the business admin to renew.', false);
    return status.subscriptionActive;
  };
  const submit = fn => e => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.target))); };
  // Only the newest request may fill the list, so a slow earlier search cannot replace a later one.
  const fill = async (title, request, kind = null) => {
    const id = ++latest.current;
    setOnly(kind); setHeading(title); setLimit(PAGE); setLoading(true); setFailed(false);
    const rows = await request;
    if (id !== latest.current) return;
    setList(rows || []); setFailed(!rows); setLoading(false);
  };
  const search = (params = {}, kind = params.listing === 'Rent' ? 'Rent' : 'Buy') => fill(HEADINGS[kind], call('/properties?' + new URLSearchParams(params)));
  const show = (rows, title = 'Matching properties') => { fill(title, rows); goTo('properties'); };
  const showOnly = kind => {
    goTo('properties');
    fill(ONLY[kind], loadEverything().then(all => all.every(Boolean) ? all.flat() : null), kind);
  };
  const browse = kind => { setTab(kind); search({ listing: kind === 'Rent' ? 'Rent' : 'Sale', ...(['Plot', 'Commercial'].includes(kind) && { types: kind }) }, kind); goTo('properties'); };
  const city = name => { const rows = everything.filter(p => p.area.toLowerCase().includes(name.toLowerCase())); show(rows, `Properties in ${name}`); };
  const toggleSave = async id => { if (await allowed()) setSaved(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]); };
  const enquire = async p => { if (!user) { note('Log in to send an enquiry', false); setModal({ type: 'login' }); } else if (await allowed()) setModal({ type: 'enquire', p }); };
  const card = p => <PropertyCard key={p._id} property={p} saved={saved.includes(p._id)} onSave={() => toggleSave(p._id)} onEnquire={() => enquire(p)} onPanorama={() => setPanorama({ image: p.panorama, title: nameOf(p) })} />;
  const current = propertyId && [...list, ...everything].find(p => p._id === propertyId);
  const similar = current ? everything.filter(p => p._id !== propertyId && p.listing === current.listing && p.type === current.type).sort((a, b) => Math.abs(a.price - current.price) - Math.abs(b.price - current.price)).slice(0, 3) : [];
  const toured = everything.find(p => p.panorama);
  const useTool = name => { setTool(name); goTo('services'); };
  const post = async () => { if (!user) open('login'); else if (await allowed()) setModal({ type: 'post' }); };
  const loadEverything = () => Promise.all(['Sale', 'Rent'].map(listing => call('/properties?listing=' + listing)));
  useEffect(() => { fill(HEADINGS.Buy, loadEverything().then(([sale, rent]) => { setEverything([...(sale ?? []), ...(rent ?? [])]); return sale; })); }, []);
  const open = async (type, path) => { if (path) setRows(await call(path) || []); setModal({ type }); };
  const shown = list.filter(p => !only || (only === 'tours' ? p.panorama : (only === 'saved' ? saved : viewed).includes(p._id)))
    .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0);
  const input = (name, label, type = 'text', extra = {}) => <label>{label}<input name={name} type={type} required {...extra} /></label>;

  return <>
    <SiteHeader user={user} saved={saved.length} viewed={viewed.length} onBrowse={browse} onTool={useTool} onSearch={() => goTo('top')} onShow={showOnly}
      onLeads={() => user ? open('leads', '/enquiries') : open('login')} onLogin={() => open('login')} onLogout={() => { setUser(null); note('Logged out'); }} onPost={post} onHome={() => goTo('top')} />
    {managing ? <MyListings key={user?.email} user={user} call={call} version={listingsVersion} onLogin={() => open('login')} onPost={() => setModal({ type: 'post' })} onEdit={listing => setModal({ type: 'post', listing })} />
      : propertyId ? <PropertyPage id={propertyId} known={current} similar={similar} cards={card} load={id => call('/properties/' + id)} isSaved={id => saved.includes(id)} onSave={toggleSave} onEnquire={enquire} onTool={useTool}
        onPhotos={(images, start, title) => setLightbox({ images, start, title })} onViewed={id => setViewed(v => [...new Set([...v, id])])} onBack={() => listPosition.current ? location.hash = 'top' : goTo('properties')} /> : <><section className="hero" id="top">
      <img className="hero-image" src={heroLarge} srcSet={`${heroSmall} 960w, ${heroLarge} 1920w`} sizes="(max-width: 700px) 960px, 100vw" alt="" fetchPriority="high" />
      <div className="hero-content">
        <h1>Find Your <strong>Dream Property</strong></h1><p>Homes • Apartments • Villas • Plots • Commercial</p>
        <SearchBar tab={tab} setTab={setTab} onSearch={(params, kind) => { search(params, kind); goTo('properties'); }} />
      </div>
    </section>
    <div className="tile-band"><FeatureTiles onTours={() => showOnly('tours')} onTool={useTool} /></div>
    <main>
      <section id="properties" aria-busy={loading}>
        <div className="bar"><h2>{heading}{!loading && !failed && <span className="count">{shown.length}</span>}</h2>
          <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Default order</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
        {loading ? <><p className="sr-only" role="status">Loading properties</p><div className="grid" aria-hidden="true">{[1, 2, 3].map(n => <div className="skeleton" key={n}><i /><b /><b /></div>)}</div></>
          : failed ? <div className="empty"><p>The properties could not be loaded. The server may be starting up, which can take a minute.</p><button onClick={() => only ? showOnly(only) : browse(tab)}>Try again</button></div>
          : !shown.length ? <div className="empty"><p>{NOTHING[only] || 'No homes match this search.'}</p><button onClick={() => browse('Buy')}>Show all homes for sale</button></div>
          : <><div className="grid">{shown.slice(0, limit).map(card)}</div>
            {shown.length > limit && <button className="show-more" onClick={() => setLimit(limit + PAGE)}>Show more properties ({shown.length - limit} left)</button>}</>}
      </section>
      {toured && <TourBanner property={toured} onOpen={() => setPanorama({ image: toured.panorama, title: nameOf(toured) })} onTours={() => showOnly('tours')} />}
      <CityLinks properties={everything} onCity={city} />
      <SellBanner onPost={post} />
      <Tools tab={tool} setTab={setTool} call={call} user={user} saved={saved} show={show} onLogin={() => open('login')} />
    </main></>}
    <SiteFooter onHome={() => goTo('top')} onBrowse={browse} onTool={useTool} onPost={post} />
    {modal && <div className="overlay" onClick={e => e.target === e.currentTarget && setModal(null)}><div className={`modal ${modal.type === 'post' ? 'property-modal' : ''}`} role="dialog" aria-modal="true">
      <button className="close" aria-label="Close" onClick={() => setModal(null)}><X size={20} /></button>
      {modal.type === 'login' && <form onSubmit={e => { const mode = e.nativeEvent.submitter.value; submit(async v => { const d = await call('/' + mode, 'POST', v); if (d) { setUser(d); setModal(null); note('Welcome to TechQivik Real Estate'); } })(e); }}>
        <div className="form-heading"><Logo onClick={() => setModal(null)} /><h2>Welcome</h2><p>Log in, or create an account with your email.</p></div>{input('email', 'Email', 'email')}{input('password', 'Password', 'password', { minLength: 8 })}<button name="mode" value="login">Log in</button><button name="mode" value="register" className="ghost">Create account</button></form>}
      {modal.type === 'enquire' && <form onSubmit={submit(async v => { if (await call('/enquiries', 'POST', { property: modal.p._id, phone: v.phone })) setModal(null); })}>
        <h2>Enquire about {modal.p.title}</h2>{input('phone', '10-digit mobile number', 'tel', { pattern: '[0-9]{10}', maxLength: 10, title: 'Enter exactly 10 digits' })}<button>Send enquiry</button></form>}
      {modal.type === 'post' && <PropertyForm key={modal.listing ? modal.listing._id + modal.listing.updatedAt : 'new'} listing={modal.listing} busy={posting} onSave={(data, andSubmit) => saveListing(modal.listing, data, andSubmit)} />}
      {modal.type === 'leads' && <><h2>Enquiries</h2>{!rows.length && <p>No enquiries yet.</p>}{rows.map(l => <p key={l._id}><b>{l.property?.title}</b><br />{l.email} · {l.phone} · {new Date(parseInt(l._id.slice(0, 8), 16) * 1000).toLocaleDateString('en-IN')}</p>)}</>}
      {modal.type === 'pending' && <><h2>Pending approvals</h2>{!rows.length && <p>Nothing to review.</p>}{rows.map(p => <div className="bar" key={p._id}><span>{p.title}, {p.area}, {money(p.price)}</span>
        {[true, false].map(a => <button key={String(a)} className={a ? '' : 'ghost'} onClick={async () => { if (await call('/properties/' + p._id, 'PATCH', { approve: a })) { setRows(r => r.filter(x => x._id !== p._id)); search(); } }}>{a ? 'Approve' : 'Reject'}</button>)}</div>)}</>}
    </div></div>}
    {lightbox && <PhotoLightbox {...lightbox} onClose={() => setLightbox(null)} />}
    {panorama && <PanoramaModal image={panorama.image} title={panorama.title} onClose={() => setPanorama(null)} />}
    {toast && <div role="status" className={`toast ${toast.ok ? '' : 'bad'}`}>{toast.text}</div>}
  </>;
}
function Root() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return ['/admin', '/superadmin'].includes(location.pathname.replace(/\/$/, '')) || hash === '#admin' ? <Admin /> : <App hash={hash} />;
}
createRoot(document.getElementById('root')).render(<Root />);
