import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { Place, Tools } from './extra.jsx';
import { SearchBar, price } from './search.jsx';
import { Admin } from './admin.jsx';
import { PanoramaModal } from './property-media.jsx';
const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

const COLORS = ['#3b6fd8', '#0f9d80', '#d9734e', '#7a5bd0'];
const money = l => l >= 100 ? `₹${(l / 100).toFixed(2)} Cr` : `₹${l} Lakh`;
const emi = l => Math.round(l * 80000 * (0.085 / 12) / (1 - (1 + 0.085 / 12) ** -240)).toLocaleString('en-IN');
const Art = ({ i }) => <svg viewBox="0 0 320 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="320" height="190" fill={COLORS[i % 4]} /><circle cx="262" cy="42" r="22" fill="#ffd978" />
  <path d="M35 190V62h100v128M150 190V105l65-42 65 42v85" fill="#fff" opacity=".93" />
  <path d="M52 82h24v22H52zM94 82h24v22H94zM52 124h24v22H52zM94 124h24v22H94zM200 145h32v45h-32z" fill="#10233f" opacity=".7" /></svg>;

function PropertyGallery({ property, index, saved, onSave, onImage, onPanorama }) {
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
    </button> : <Art i={index} />}
    <span className="tag">Approved listing</span>
    <button className="heart" aria-label="Save home" aria-pressed={saved.includes(property._id)} onClick={onSave}>{saved.includes(property._id) ? '♥' : '♡'}</button>
    {images.length > 1 && <>
      <button className="gallery-arrow previous" type="button" aria-label="Previous photo" onClick={() => move(-1)}>‹</button>
      <button className="gallery-arrow next" type="button" aria-label="Next photo" onClick={() => move(1)}>›</button>
      <span className="gallery-count">{current + 1} / {images.length}</span>
    </>}
    {property.panorama && <button className="panorama-button" type="button" onClick={() => onPanorama(property.panorama, property.title)}>360° view</button>}
  </div>;
}

function PropertyForm({ onSubmit, busy }) {
  const [photos, setPhotos] = useState([]), [panorama, setPanorama] = useState(null);
  const [listing, setListing] = useState('Sale');
  const [photoPreviews, setPhotoPreviews] = useState([]), [panoramaPreview, setPanoramaPreview] = useState('');
  useEffect(() => {
    const urls = photos.map(file => URL.createObjectURL(file));
    setPhotoPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [photos]);
  useEffect(() => {
    if (!panorama) { setPanoramaPreview(''); return undefined; }
    const url = URL.createObjectURL(panorama);
    setPanoramaPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [panorama]);
  const submitForm = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    photos.forEach(file => data.append('images', file));
    if (panorama) data.append('panorama', panorama);
    onSubmit(data);
  };
  return <form className="property-form" onSubmit={submitForm}>
    <div className="form-heading"><span className="eyebrow">LIST YOUR PROPERTY</span><h2>Show your home at its best</h2><p>Add clear photos and a 360° panorama so buyers can explore before enquiring.</p></div>
    <div className="property-fields">
      <label>Property title<input name="title" placeholder="e.g. Sunlit 3 BHK near the park" required /></label>
      <Place name="area" required />
      <label>Bedrooms<input name="bhk" type="number" min="0" max="20" placeholder="e.g. 3" /></label>
      <label>Price ({listing === 'Rent' ? '₹ / month' : '₹ lakh'})<input name="price" type="number" min="1" step="any" placeholder={listing === 'Rent' ? 'e.g. 25000' : 'e.g. 72'} required /></label>
      <label>Property type<select name="type"><option>Flat</option><option>House/Villa</option><option>Plot</option><option>Commercial</option></select></label>
      <label>Listing type<select name="listing" value={listing} onChange={event => setListing(event.target.value)}><option>Sale</option><option>Rent</option></select></label>
    </div>
    <section className="upload-section">
      <div><h3>Property photos <span>Up to 8</span></h3><p>JPG, PNG or WebP · maximum 8 MB each</p></div>
      <label className="upload-drop">
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length >= 8} onChange={event => {
          const picked = [...event.target.files];
          setPhotos(existing => [...existing, ...picked].slice(0, 8));
          event.target.value = '';
        }} />
        <span className="upload-icon">＋</span><strong>Choose photos</strong><small>or browse from your device</small>
      </label>
      {photos.length > 0 && <div className="photo-previews">{photos.map((file, i) => <div className="photo-preview" key={`${file.name}-${file.lastModified}-${i}`}>
        <img src={photoPreviews[i]} alt={`Selected property photo ${i + 1}`} /><button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(items => items.filter((_, n) => n !== i))}>×</button>
      </div>)}</div>}
    </section>
    <section className="upload-section panorama-upload-section">
      <div><h3>360° virtual tour <span>Optional</span></h3><p>Upload an equirectangular 360° JPG, PNG or WebP panorama · maximum 8 MB</p></div>
      <label className="upload-drop panorama-drop">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { setPanorama(event.target.files?.[0] || null); event.target.value = ''; }} />
        {panoramaPreview ? <img src={panoramaPreview} alt="Selected 360 panorama preview" /> : <><span className="upload-icon">◉</span><strong>{panorama ? panorama.name : 'Choose 360° panorama'}</strong><small>Use a full 360° equirectangular image</small></>}
      </label>
      {panorama && <button type="button" className="remove-panorama" onClick={() => setPanorama(null)}>Remove panorama</button>}
    </section>
    <button className="submit-property" disabled={busy}>{busy ? 'Uploading photos…' : 'Submit property for approval'}</button>
  </form>;
}

function PhotoLightbox({ image, title, onClose }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => { setZoom(1); }, [image]);
  return <div className="media-overlay" role="dialog" aria-modal="true" aria-label={`${title} photos`} onClick={event => event.target === event.currentTarget && onClose()}>
    <button className="media-close" type="button" aria-label="Close photo" onClick={onClose}>×</button>
    <div className="zoom-controls"><button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(.5, value - .25))}>−</button><span>{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(3, value + .25))}>＋</button></div>
    <img className="lightbox-image" src={image} alt={title} style={{ transform: `scale(${zoom})` }} />
    <p>{title}</p>
  </div>;
}

function App() {
  const [user, setUser] = useState(() => stored('user', null)), [list, setList] = useState([]), [saved, setSaved] = useState(() => stored('saved', [])), [viewed, setViewed] = useState(() => stored('viewed', [])), [menu, setMenu] = useState(false), [only, setOnly] = useState(null);
  const [modal, setModal] = useState(null), [toast, setToast] = useState(null), [rows, setRows] = useState([]);
  const [posting, setPosting] = useState(false), [lightbox, setLightbox] = useState(null), [panorama, setPanorama] = useState(null);
  const [sort, setSort] = useState('new');
  const note = (text, ok = true) => { setToast({ text, ok }); setTimeout(() => setToast(null), 3500); };

  useEffect(() => { try { localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('saved', JSON.stringify(saved)); localStorage.setItem('viewed', JSON.stringify(viewed)); } catch {} }, [user, saved, viewed]);

  async function call(path, method = 'GET', body) {
    try {
      const r = await fetch(API_URL + path, { method, body: body && JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...(user && { Authorization: `Bearer ${user.token}` }) } });
      const d = await r.json();
      if (d.error || d.message) note(d.error || d.message, r.ok);
      if (r.status === 401 && user) setUser(null);
      if (r.status === 403 && /subscription expired/i.test(d.error || '')) setUser(current => current ? { ...current, subscriptionActive: false } : current);
      return r.ok ? d : null;
    } catch { note('Server is not ready yet. Try again shortly.', false); return null; }
  }
  async function submitProperty(data) {
    const headers = new Headers();
    if (user?.token) headers.set('Authorization', ['Bearer', user.token].join(' '));
    try {
      const response = await fetch(API_URL + '/properties', { method: 'POST', body: data, headers });
      const result = await response.json();
      if (result.error || result.message) note(result.error || result.message, response.ok);
      if (response.status === 401) setUser(null);
      return response.ok;
    } catch {
      note('Could not reach the server. Check your connection and try again.', false);
      return false;
    }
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
  const search = async (params = {}) => { setOnly(null); setList(await call('/properties?' + new URLSearchParams(params)) || []); };
  useEffect(() => { search(); }, []);
  const open = async (type, path) => { if (path) setRows(await call(path) || []); setModal({ type }); };
  const shown = list.filter(p => !only || (only === 'saved' ? saved : viewed).includes(p._id))
    .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0);
  const input = (name, label, type = 'text', extra = {}) => <label>{label}<input name={name} type={type} required {...extra} /></label>;

  return <>
    <header><a className="logo" href="#top"><span className="brandmark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M4 15 16 5l12 10v13H19v-8h-6v8H4z" /></svg></span><span className="brand-copy"><span>TechQivik</span><small>Realestate</small></span></a><nav>
      <div className="menu"><button className="link" aria-expanded={menu} onClick={() => setMenu(!menu)}>My activity ▾</button>{menu && <div onClick={() => setMenu(false)}>{user && <small>{user.email}</small>}
        <button onClick={() => user ? open('leads', '/enquiries') : open('login')}>Contacted properties</button><button onClick={() => setOnly('saved')}>Shortlisted ({saved.length})</button><button onClick={() => setOnly('viewed')}>Viewed ({viewed.length})</button><button onClick={() => search()}>All properties</button><a href="/admin">Business admin</a><a href="/superadmin">Superadmin</a></div>}</div>
      <a className="link portal-link" href="/admin">Business admin</a>
      <button className="link" onClick={() => user ? (setUser(null), note('Logged out')) : open('login')}>{user ? 'Log out' : 'Log in'}</button>
      <button className="accent" onClick={async () => { if (!user) open('login'); else if (await allowed()) setModal({ type: 'post' }); }}>Post property</button>
    </nav></header>
    <section className="hero" id="top">
      <h1>Find a home you’ll love in Tamil Nadu</h1><p>Search approved listings and send your enquiry directly.</p>
      <SearchBar onSearch={search} />
    </section>
    <main>
      <Tools call={call} user={user} saved={saved} show={l => { setOnly(null); setList(l); }} onLogin={() => open('login')} />
      <div className="bar"><h2>{only === 'saved' ? 'Shortlisted' : only === 'viewed' ? 'Viewed' : 'Properties'} ({shown.length})</h2>
        <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Default order</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
      {!shown.length && <p>No homes found. <button onClick={() => search()}>Clear filters</button></p>}
      <div className="grid">{shown.map((p, i) => <article key={p._id}>
        <PropertyGallery property={p} index={i} saved={saved} onImage={(image, title) => setLightbox({ image, title })} onPanorama={(image, title) => setPanorama({ image, title })}
          onSave={async () => { if (await allowed()) setSaved(s => s.includes(p._id) ? s.filter(x => x !== p._id) : [...s, p._id]); }} />
        <div className="body"><strong>{price(p)}</strong><h3>{p.title}</h3><p>{p.bhk ? `${p.bhk} BHK ` : ''}{p.type} · {p.area}, Tamil Nadu</p>{p.listing !== 'Rent' && <p className="muted">Indicative EMI ₹{emi(p.price)}/month*</p>}
          <div className="actions"><a href={`https://www.google.com/maps?q=${encodeURIComponent(p.area + ' Tamil Nadu')}`} target="_blank" rel="noreferrer" onClick={() => setViewed(v => [...new Set([...v, p._id])])}>View area</a>
            <button onClick={async () => { if (!user) { note('Log in to send an enquiry', false); setModal({ type: 'login' }); } else if (await allowed()) setModal({ type: 'enquire', p }); }}>Enquire now</button></div></div>
      </article>)}</div>
      <p className="muted">*Estimate: 80% loan, 8.5% interest, 20 years.</p>
    </main>
    <footer>TechQivik Realestate · Homes across Tamil Nadu</footer>
    {modal && <div className="overlay" onClick={e => e.target === e.currentTarget && setModal(null)}><div className={`modal ${modal.type === 'post' ? 'property-modal' : ''}`} role="dialog" aria-modal="true">
      <button className="close" aria-label="Close" onClick={() => setModal(null)}>✕</button>
      {modal.type === 'login' && <form onSubmit={e => { const mode = e.nativeEvent.submitter.value; submit(async v => { const d = await call('/' + mode, 'POST', v); if (d) { setUser(d); setModal(null); note('Welcome to TechQivik Realestate'); } })(e); }}>
        <h2>Welcome</h2>{input('email', 'Email', 'email')}{input('password', 'Password', 'password', { minLength: 8 })}<button name="mode" value="login">Log in</button><button name="mode" value="register" className="ghost">Create account</button></form>}
      {modal.type === 'enquire' && <form onSubmit={submit(async v => { if (await call('/enquiries', 'POST', { property: modal.p._id, phone: v.phone })) setModal(null); })}>
        <h2>Enquire about {modal.p.title}</h2>{input('phone', '10-digit mobile number', 'tel', { pattern: '[0-9]{10}', maxLength: 10, title: 'Enter exactly 10 digits' })}<button>Send enquiry</button></form>}
      {modal.type === 'post' && <PropertyForm busy={posting} onSubmit={async data => {
        setPosting(true);
        try { if (await submitProperty(data)) { setModal(null); note('Property submitted'); } }
        finally { setPosting(false); }
      }} />}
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
  return ['/admin', '/superadmin'].includes(location.pathname.replace(/\/$/, '')) || hash === '#admin' ? <Admin /> : <App />;
}
createRoot(document.getElementById('root')).render(<Root />);
