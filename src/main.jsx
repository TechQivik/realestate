import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BedDouble, ChevronLeft, ChevronRight, Heart, House, Map, MapPin, Minus, Plus, Rotate3d, X } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import './style.css';
import heroLarge from './assets/hero-1920.webp';
import heroSmall from './assets/hero-960.webp';
import { Tools } from './extra.jsx';
import { SearchBar, price } from './search.jsx';
import { Admin } from './admin.jsx';
import { PanoramaModal } from './property-media.jsx';
import { PropertyForm } from './property-form.jsx';
import { MyListings } from './my-listings.jsx';
import { FeatureTiles, Logo, SellBanner, SiteFooter, SiteHeader } from './site.jsx';
const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

const money = l => l >= 100 ? `₹${(l / 100).toFixed(2)} Cr` : `₹${l} Lakh`;
const emi = l => Math.round(l * 80000 * (0.085 / 12) / (1 - (1 + 0.085 / 12) ** -240)).toLocaleString('en-IN');
const HEADINGS = { Buy: 'Properties for sale', Rent: 'Properties for rent', Plot: 'Plots for sale', Commercial: 'Commercial property' };
const ONLY = { saved: 'Shortlisted', viewed: 'Viewed', tours: 'Homes with a 360° tour' };
const NOTHING = { saved: 'You have not shortlisted a home yet. Tap the heart on a property to keep it here.', viewed: 'Homes you open on the map appear here.', tours: 'No property has a 360° tour yet. Owners can add one when they list a home.' };
// Shown when the owner has not added a photo.
const Art = () => <div className="no-image"><House size={54} strokeWidth={1.3} /><span>Photo not added yet</span></div>;

function PropertyGallery({ property, saved, onSave, onImage, onPanorama }) {
  const [current, setCurrent] = useState(0);
  const images = property.images || [];
  useEffect(() => {
    if (images.length < 2) return undefined;
    const timer = setInterval(() => setCurrent(value => (value + 1) % images.length), 4000);
    return () => clearInterval(timer);
  }, [images.length]);
  const move = direction => setCurrent(value => (value + direction + images.length) % images.length);
  return <div className="art property-gallery">
    {images.length ? <button className="gallery-photo" type="button" onClick={() => onImage(images[current], property.title)}>
      <img src={images[current]} alt={`${property.title} photo ${current + 1}`} loading="lazy" />
    </button> : <Art />}
    <span className="tag">{property.listing === 'Rent' ? 'For rent' : 'For sale'}</span>
    <button className="heart" aria-label="Save home" aria-pressed={saved.includes(property._id)} onClick={onSave}><Heart size={20} /></button>
    {images.length > 1 && <>
      <button className="gallery-arrow previous" type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
      <button className="gallery-arrow next" type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight size={20} /></button>
      <span className="gallery-count">{current + 1} / {images.length}</span>
    </>}
    {property.panorama && <button className="panorama-button" type="button" onClick={() => onPanorama(property.panorama, property.title)}><Rotate3d size={17} />360° view</button>}
  </div>;
}

function PhotoLightbox({ image, title, onClose }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => { setZoom(1); }, [image]);
  return <div className="media-overlay" role="dialog" aria-modal="true" aria-label={`${title} photos`} onClick={event => event.target === event.currentTarget && onClose()}>
    <button className="media-close" type="button" aria-label="Close photo" onClick={onClose}><X size={22} /></button>
    <div className="zoom-controls"><button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(.5, value - .25))}><Minus size={18} /></button><span>{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(3, value + .25))}><Plus size={18} /></button></div>
    <img className="lightbox-image" src={image} alt={title} style={{ transform: `scale(${zoom})` }} />
    <p>{title}</p>
  </div>;
}

function App({ hash }) {
  const [user, setUser] = useState(() => stored('user', null)), [list, setList] = useState([]), [saved, setSaved] = useState(() => stored('saved', [])), [viewed, setViewed] = useState(() => stored('viewed', [])), [only, setOnly] = useState(null);
  const [modal, setModal] = useState(null), [toast, setToast] = useState(null), [rows, setRows] = useState([]);
  const [posting, setPosting] = useState(false), [listingsVersion, setListingsVersion] = useState(0), [lightbox, setLightbox] = useState(null), [panorama, setPanorama] = useState(null);
  const [sort, setSort] = useState('new'), [tab, setTab] = useState('Buy'), [heading, setHeading] = useState(HEADINGS.Buy);
  const [tool, setTool] = useState('AI search'), [target, setTarget] = useState(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const managing = hash === '#my-listings';
  // Sections exist only on the home page, so leave My listings first and scroll once the page is there.
  const goTo = id => { if (managing) location.hash = 'top'; setTarget({ id }); };
  useEffect(() => {
    if (!target || managing) return;
    const section = document.getElementById(target.id);
    section?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (target.id === 'top') document.querySelector('.finder input')?.focus({ preventScroll: true });
    setTarget(null);
  }, [target, managing]);
  const note = (text, ok = true) => { setToast({ text, ok }); setTimeout(() => setToast(null), 3500); };

  useEffect(() => { try { localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('saved', JSON.stringify(saved)); localStorage.setItem('viewed', JSON.stringify(viewed)); } catch {} }, [user, saved, viewed]);

  async function call(path, method = 'GET', body) {
    try {
      const form = body instanceof FormData;
      const r = await fetch(API_URL + path, { method, body: form ? body : body && JSON.stringify(body),
        headers: { ...(!form && { 'Content-Type': 'application/json' }), ...(user && { Authorization: `Bearer ${user.token}` }) } });
      const d = await r.json();
      if (d.error || d.message) note(d.error || d.message, r.ok);
      if (r.status === 401 && user) setUser(null);
      if (r.status === 403 && /subscription expired/i.test(d.error || '')) setUser(current => current ? { ...current, subscriptionActive: false } : current);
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
    setOnly(kind); setHeading(title); setLoading(true); setFailed(false);
    const rows = await request;
    if (id !== latest.current) return;
    setList(rows || []); setFailed(!rows); setLoading(false);
  };
  const search = (params = {}, kind = params.listing === 'Rent' ? 'Rent' : 'Buy') => fill(HEADINGS[kind], call('/properties?' + new URLSearchParams(params)));
  const show = (rows, title = 'Matching properties') => { fill(title, rows); goTo('properties'); };
  const showOnly = kind => {
    goTo('properties');
    fill(ONLY[kind], Promise.all(['Sale', 'Rent'].map(listing => call('/properties?listing=' + listing))).then(all => all.every(Boolean) ? all.flat() : null), kind);
  };
  const browse = kind => { setTab(kind); search({ listing: kind === 'Rent' ? 'Rent' : 'Sale', ...(['Plot', 'Commercial'].includes(kind) && { types: kind }) }, kind); goTo('properties'); };
  const useTool = name => { setTool(name); goTo('services'); };
  const post = async () => { if (!user) open('login'); else if (await allowed()) setModal({ type: 'post' }); };
  useEffect(() => { search(); }, []);
  const open = async (type, path) => { if (path) setRows(await call(path) || []); setModal({ type }); };
  const shown = list.filter(p => !only || (only === 'tours' ? p.panorama : (only === 'saved' ? saved : viewed).includes(p._id)))
    .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0);
  const input = (name, label, type = 'text', extra = {}) => <label>{label}<input name={name} type={type} required {...extra} /></label>;

  return <>
    <SiteHeader user={user} saved={saved.length} viewed={viewed.length} onBrowse={browse} onTool={useTool} onSearch={() => goTo('top')} onShow={showOnly}
      onLeads={() => user ? open('leads', '/enquiries') : open('login')} onLogin={() => open('login')} onLogout={() => { setUser(null); note('Logged out'); }} onPost={post} />
    {managing ? <MyListings key={user?.email} user={user} call={call} version={listingsVersion} onLogin={() => open('login')} onPost={() => setModal({ type: 'post' })} onEdit={listing => setModal({ type: 'post', listing })} /> : <><section className="hero" id="top">
      <img className="hero-image" src={heroLarge} srcSet={`${heroSmall} 960w, ${heroLarge} 1920w`} sizes="(max-width: 700px) 960px, 100vw" alt="" fetchPriority="high" />
      <div className="hero-content">
        <h1>Find Your <strong>Dream Property</strong></h1><p>Homes • Apartments • Villas • Plots • Commercial</p>
        <SearchBar tab={tab} setTab={setTab} onSearch={(params, kind) => { search(params, kind); goTo('properties'); }} />
      </div>
    </section>
    <main>
      <FeatureTiles onTours={() => showOnly('tours')} onTool={useTool} />
      <section id="properties" aria-busy={loading}>
        <div className="bar"><h2>{heading}{!loading && !failed && <span className="count">{shown.length}</span>}</h2>
          <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Default order</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
        {loading ? <><p className="sr-only" role="status">Loading properties</p><div className="grid" aria-hidden="true">{[1, 2, 3].map(n => <div className="skeleton" key={n}><i /><b /><b /></div>)}</div></>
          : failed ? <div className="empty"><p>The properties could not be loaded. The server may be starting up, which can take a minute.</p><button onClick={() => only ? showOnly(only) : browse(tab)}>Try again</button></div>
          : !shown.length ? <div className="empty"><p>{NOTHING[only] || 'No homes match this search.'}</p><button onClick={() => browse('Buy')}>Show all homes for sale</button></div>
          : <div className="grid">{shown.map(p => <article key={p._id}>
            <PropertyGallery property={p} saved={saved} onImage={(image, title) => setLightbox({ image, title })} onPanorama={(image, title) => setPanorama({ image, title })}
              onSave={async () => { if (await allowed()) setSaved(s => s.includes(p._id) ? s.filter(x => x !== p._id) : [...s, p._id]); }} />
            <div className="body"><strong className="price">{price(p)}</strong><h3>{p.title}</h3><p className="place-line"><MapPin size={16} />{p.area}, Tamil Nadu</p>
              <p className="facts">{p.bhk > 0 && <span><BedDouble size={17} />{p.bhk} BHK</span>}<span><House size={16} />{p.type}</span></p>
              {p.listing !== 'Rent' && <p className="muted">Indicative EMI ₹{emi(p.price)}/month*</p>}
              <div className="actions"><a className="outline" href={`https://www.google.com/maps?q=${encodeURIComponent(p.area + ' Tamil Nadu')}`} target="_blank" rel="noreferrer" onClick={() => setViewed(v => [...new Set([...v, p._id])])}><Map size={17} />View area</a>
                <button onClick={async () => { if (!user) { note('Log in to send an enquiry', false); setModal({ type: 'login' }); } else if (await allowed()) setModal({ type: 'enquire', p }); }}>Enquire now</button></div></div>
          </article>)}</div>}
        {!loading && shown.some(p => p.listing !== 'Rent') && <p className="muted">*Estimate: 80% loan, 8.5% interest, 20 years.</p>}
      </section>
      <SellBanner onPost={post} />
      <Tools tab={tool} setTab={setTool} call={call} user={user} saved={saved} show={show} onLogin={() => open('login')} />
    </main></>}
    <SiteFooter onBrowse={browse} onTool={useTool} onPost={post} />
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
    {lightbox && <PhotoLightbox image={lightbox.image} title={lightbox.title} onClose={() => setLightbox(null)} />}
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
