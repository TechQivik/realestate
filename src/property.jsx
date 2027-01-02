import { useEffect, useState } from 'react';
import { ArrowLeft, Bath, BedDouble, Building2, CalendarCheck, ChevronLeft, ChevronRight, ExternalLink, Heart, Images, IndianRupee, KeyRound, MapPin, Maximize2, Rotate3d, Share2, ShieldCheck, Tag } from 'lucide-react';
import { NoPhoto, Panorama, Photo } from './property-media.jsx';
import { price } from './search.jsx';

export const emi = lakh => Math.round(lakh * 80000 * (0.085 / 12) / (1 - (1 + 0.085 / 12) ** -240)).toLocaleString('en-IN');
// Saved addresses can be long ("Adyar, Chennai, Chennai District, Tamil Nadu, 600020, India"). Cards need the first two useful parts.
export const shortArea = area => [...new Set(String(area).split(',').map(part => part.trim()))].filter(part => part && !/^(tamil nadu|india|\d+|.* district)$/i.test(part)).slice(0, 2).join(', ') || area;
const TYPE = { Flat: 'Apartment', 'House/Villa': 'House / Villa' };
export const typeName = type => TYPE[type] ?? type;
// Sample listings are marked with a label, so the "Sample: " in front of their title is not repeated.
export const nameOf = p => p.sample ? p.title.replace(/^sample:\s*/i, '') : p.title;
const size = p => `${Number(p.areaSqft).toLocaleString('en-IN')} sq ft`;

const SaveButton = ({ saved, onSave }) => <button className="heart" type="button" aria-label="Save home" aria-pressed={saved} onClick={onSave}><Heart size={20} /></button>;

export function PropertyCard({ property: p, saved, onSave, onEnquire, onPanorama }) {
  const [current, setCurrent] = useState(0);
  const images = p.images || [], link = `#property/${p._id}`;
  const move = step => setCurrent(value => (value + step + images.length) % images.length);
  return <article>
    <div className="property-gallery">
      <a href={link} tabIndex={-1} aria-hidden="true">{images.length ? <Photo src={images[current]} width={560} alt="" loading="lazy" /> : <NoPhoto />}</a>
      <span className="tags"><span className="tag">{p.listing === 'Rent' ? 'For rent' : 'For sale'}</span>{p.sample && <span className="tag sample">Sample</span>}</span>
      <SaveButton saved={saved} onSave={onSave} />
      {images.length > 1 && <>
        <button className="gallery-arrow previous" type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
        <button className="gallery-arrow next" type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight size={20} /></button>
        <span className="gallery-count">{current + 1} / {images.length}</span>
      </>}
      {p.panorama && <button className="panorama-button" type="button" onClick={onPanorama}><Rotate3d size={17} />360° view</button>}
    </div>
    <div className="body">
      <strong className="price">{price(p)}</strong>
      <h3><a href={link}>{nameOf(p)}</a></h3>
      <p className="place-line"><MapPin size={16} />{shortArea(p.area)}</p>
      <p className="facts">{p.bhk > 0 && <span><BedDouble size={17} />{p.bhk} BHK</span>}{p.bathrooms > 0 && <span><Bath size={17} />{p.bathrooms} Bath</span>}{p.areaSqft > 0 && <span><Maximize2 size={15} />{size(p)}</span>}<span><Building2 size={16} />{typeName(p.type)}</span></p>
      <div className="actions"><a className="outline" href={link} aria-label={`View details of ${nameOf(p)}`}>View details</a>{!p.sample && <button type="button" onClick={onEnquire}>Enquire now</button>}</div>
    </div>
  </article>;
}

export function PropertyPage({ id, known, similar, load, isSaved, onSave, onEnquire, onPhotos, onViewed, onTool, onBack, cards }) {
  const [fetched, setFetched] = useState(null), [failed, setFailed] = useState(false), [view, setView] = useState('photos'), [current, setCurrent] = useState(0), [copied, setCopied] = useState(false);
  const p = known ?? (fetched?._id === id ? fetched : null);
  const fetchIt = async () => { setFailed(false); const answer = await load(id); if (answer) setFetched(answer); else setFailed(true); };
  useEffect(() => { setView('photos'); setCurrent(0); setCopied(false); if (!known) fetchIt(); }, [id]);
  useEffect(() => {
    if (!p) return undefined;
    onViewed(p._id);
    const before = document.title;
    document.title = `${nameOf(p)}, ${shortArea(p.area)} | TechQivik Real Estate`;
    return () => { document.title = before; };
  }, [p?._id]);
  const back = <button className="ghost back" type="button" onClick={onBack}><ArrowLeft size={18} />Back to properties</button>;
  if (!p) return <main className="property-page">{back}{failed ? <div className="empty"><p>This property could not be opened. It may have been sold or removed.</p><button onClick={fetchIt}>Try again</button></div> : <div className="skeleton" role="status" aria-label="Loading the property"><i /><b /><b /></div>}</main>;

  const name = nameOf(p), images = p.images || [], rent = p.listing === 'Rent';
  const share = async () => {
    const link = location.href;
    try { if (navigator.share) await navigator.share({ title: name, url: link }); else { await navigator.clipboard.writeText(link); setCopied(true); } } catch {}
  };
  const facts = [[IndianRupee, rent ? 'Monthly rent' : 'Price', price(p)], [Building2, 'Property type', typeName(p.type)], ...(p.bhk > 0 ? [[BedDouble, 'Bedrooms', `${p.bhk} BHK`]] : []), ...(p.bathrooms > 0 ? [[Bath, 'Bathrooms', p.bathrooms]] : []), ...(p.areaSqft > 0 ? [[Maximize2, p.type === 'Plot' ? 'Land area' : 'Size', size(p)]] : []), ...(p.possession ? [[CalendarCheck, 'Possession', p.possession]] : []), [rent ? KeyRound : Tag, 'Listed for', rent ? 'Rent' : 'Sale'], [MapPin, 'Location', shortArea(p.area)]];
  return <main className="property-page">
    {back}
    <div className="property-title"><div><h1>{name}{p.sample && <span className="tag sample">Sample</span>}</h1><p className="place-line"><MapPin size={18} />{p.area}</p></div>
      <div className="title-actions"><button className="ghost" type="button" onClick={share}><Share2 size={18} />{copied ? 'Link copied' : 'Share'}</button><button className="ghost save" type="button" aria-pressed={isSaved(p._id)} onClick={() => onSave(p._id)}><Heart size={18} />{isSaved(p._id) ? 'Saved' : 'Save'}</button></div></div>
    <div className="property-layout">
      <div className="property-main">
        <section className="media-stage" aria-label="Photos and 360° view">
          {p.panorama && <div className="media-stage-tabs"><button type="button" aria-pressed={view === 'photos'} onClick={() => setView('photos')}><Images size={18} />Photos</button><button type="button" aria-pressed={view === '360'} onClick={() => setView('360')}><Rotate3d size={18} />360° view</button></div>}
          {view === '360' && p.panorama ? <><Panorama image={p.panorama} title={name} rotate /><p className="muted">Drag to look around. Use the corner button for full screen.</p></> : <>
            <div className="media-stage-photo">{images.length ? <button type="button" aria-label="Open photo full screen" onClick={() => onPhotos(images, current, name)}><Photo src={images[current]} width={1000} alt={`${name} photo ${current + 1}`} /></button> : <NoPhoto />}
              {images.length > 1 && <span className="gallery-count">{current + 1} / {images.length}</span>}</div>
            {images.length > 1 && <div className="thumbs">{images.map((url, i) => <button key={url} type="button" aria-label={`Show photo ${i + 1}`} aria-pressed={i === current} onClick={() => setCurrent(i)}><Photo src={url} width={160} alt="" /></button>)}</div>}
          </>}
        </section>
        <section className="panel-card"><h2>Property details</h2><dl className="fact-grid">{facts.map(([Icon, label, value]) => <div key={label}><Icon size={22} /><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
        {p.description && <section className="panel-card"><h2>About this property</h2><p className="description">{p.description}</p></section>}
        <section className="panel-card location-card"><div><h2>Location</h2><p>{p.area}</p></div><a className="outline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(/tamil nadu/i.test(p.area) ? p.area : p.area + ', Tamil Nadu')}`} target="_blank" rel="noreferrer">Open in Google Maps <ExternalLink size={16} /></a></section>
      </div>
      <aside className="enquiry-card">
        <strong className="price">{price(p)}</strong>
        {!rent && <p className="muted">About ₹{emi(p.price)} a month, with an 80% loan at 8.5% for 20 years.</p>}
        {p.sample ? <p className="sample-note">This is a sample listing that shows how the site works. It is not a real property, so you cannot enquire about it.</p> : <button type="button" onClick={() => onEnquire(p)}>Enquire now</button>}
        {!rent && <button className="ghost" type="button" onClick={() => onTool('EMI compare')}>Compare loan EMIs</button>}
        <p className="safety"><ShieldCheck size={20} /><span>Visit the property and check its documents before you pay anything. <button type="button" onClick={() => onTool('RERA check')}>Check a RERA number</button></span></p>
      </aside>
    </div>
    {similar.length > 0 && <section className="similar"><h2>Similar properties</h2><div className="grid">{similar.map(cards)}</div></section>}
    {!p.sample && <div className="mobile-enquire"><strong>{price(p)}</strong><button type="button" onClick={() => onEnquire(p)}>Enquire now</button></div>}
  </main>;
}
