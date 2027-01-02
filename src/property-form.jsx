import { useEffect, useState } from 'react';
import { Place } from './extra.jsx';

const TYPES = ['Flat', 'House/Villa', 'Plot', 'Commercial'];

// Creates a listing, or edits the one passed in.
export function PropertyForm({ listing: saved, onSave, busy }) {
  const status = saved?.status ?? 'draft', needsSubmit = status === 'draft' || status === 'rejected';
  const [kept, setKept] = useState(saved?.images ?? []), [keepPanorama, setKeepPanorama] = useState(Boolean(saved?.panorama));
  const [photos, setPhotos] = useState([]), [panorama, setPanorama] = useState(null);
  const [listing, setListing] = useState(saved?.listing ?? 'Sale');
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
    if (saved) data.append('keepImages', JSON.stringify(kept));
    if (panorama) data.append('panorama', panorama);
    else if (saved?.panorama && !keepPanorama) data.append('removePanorama', 'true');
    onSave(data, event.nativeEvent.submitter?.value === 'submit');
  };
  return <form className="property-form" onSubmit={submitForm}>
    <div className="form-heading"><span className="eyebrow">{saved ? 'EDIT YOUR LISTING' : 'LIST YOUR PROPERTY'}</span><h2>{saved ? saved.title || 'Untitled draft' : 'Show your home at its best'}</h2><p>{status === 'approved' ? 'This listing is live. You can correct the title at any time. Any other change takes it off the site until it is approved again.' : 'Add clear photos and a 360° panorama so buyers can explore before enquiring.'}</p>
      {status === 'rejected' && saved.rejectionReason && <p className="listing-reason"><b>Why it was not approved:</b> {saved.rejectionReason}</p>}</div>
    <div className="property-fields">
      <label>Property title<input name="title" defaultValue={saved?.title} maxLength={150} placeholder="e.g. Sunlit 3 BHK near the park" required /></label>
      <Place name="area" initial={saved?.area} required />
      <label>Bedrooms<input name="bhk" type="number" min="0" max="20" defaultValue={saved?.bhk || ''} placeholder="e.g. 3" /></label>
      <label>Price ({listing === 'Rent' ? '₹ / month' : '₹ lakh'})<input name="price" type="number" min="1" step="any" defaultValue={saved?.price ?? ''} placeholder={listing === 'Rent' ? 'e.g. 25000' : 'e.g. 72'} required /></label>
      <label>Property type<select name="type" defaultValue={saved?.type ?? 'Flat'}>{[...new Set([...TYPES, ...(saved?.type ? [saved.type] : [])])].map(type => <option key={type}>{type}</option>)}</select></label>
      <label>Listing type<select name="listing" value={listing} onChange={event => setListing(event.target.value)}><option>Sale</option><option>Rent</option></select></label>
      <label>Bathrooms (optional)<input name="bathrooms" type="number" min="0" max="20" step="1" defaultValue={saved?.bathrooms || ''} placeholder="e.g. 2" /></label>
      <label>Size in sq ft (optional)<input name="areaSqft" type="number" min="0" step="any" defaultValue={saved?.areaSqft || ''} placeholder="For a plot, the land area" /></label>
      <label>Possession (optional)<select name="possession" defaultValue={saved?.possession ?? ''}><option value="">Not stated</option><option>Ready to Move</option><option>Under Construction</option></select></label>
      <label className="wide">Description (optional)<textarea name="description" rows="4" maxLength={2000} defaultValue={saved?.description ?? ''} placeholder="What makes this property a good choice?" /></label>
    </div>
    <section className="upload-section">
      <div><h3>Property photos <span>Up to 8</span></h3><p>JPG, PNG or WebP · maximum 8 MB each</p></div>
      <label className="upload-drop">
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={kept.length + photos.length >= 8} onChange={event => {
          const picked = [...event.target.files];
          setPhotos(existing => [...existing, ...picked].slice(0, 8 - kept.length));
          event.target.value = '';
        }} />
        <span className="upload-icon">＋</span><strong>Choose photos</strong><small>or browse from your device</small>
      </label>
      {kept.length + photos.length > 0 && <div className="photo-previews">{kept.map((url, i) => <div className="photo-preview" key={url}>
        <img src={url} alt={`Saved property photo ${i + 1}`} /><button type="button" aria-label={`Remove saved photo ${i + 1}`} onClick={() => setKept(items => items.filter(item => item !== url))}>×</button>
      </div>)}{photos.map((file, i) => <div className="photo-preview" key={`${file.name}-${file.lastModified}-${i}`}>
        <img src={photoPreviews[i]} alt={`Selected property photo ${i + 1}`} /><button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(items => items.filter((_, n) => n !== i))}>×</button>
      </div>)}</div>}
    </section>
    <section className="upload-section panorama-upload-section">
      <div><h3>360° virtual tour <span>Optional</span></h3><p>Upload an equirectangular 360° JPG, PNG or WebP panorama · maximum 8 MB</p></div>
      <label className="upload-drop panorama-drop">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { setPanorama(event.target.files?.[0] || null); event.target.value = ''; }} />
        {panoramaPreview || keepPanorama ? <img src={panoramaPreview || saved.panorama} alt="Selected 360 panorama preview" /> : <><span className="upload-icon">◉</span><strong>{panorama ? panorama.name : 'Choose 360° panorama'}</strong><small>Use a full 360° equirectangular image</small></>}
      </label>
      {(panorama || keepPanorama) && <button type="button" className="remove-panorama" onClick={() => { setPanorama(null); setKeepPanorama(false); }}>Remove panorama</button>}
    </section>
    {needsSubmit && <label className="authority"><input type="checkbox" required /><span>I own this property or have the owner's permission to list it.</span></label>}
    <div className="form-actions">
      {needsSubmit && <button className="ghost save-draft" value="save" formNoValidate disabled={busy}>{status === 'rejected' ? 'Save without submitting' : 'Save draft'}</button>}
      <button className="submit-property" value={needsSubmit ? 'submit' : 'save'} disabled={busy}>{busy ? 'Saving…' : needsSubmit ? 'Submit for approval' : 'Save changes'}</button>
    </div>
  </form>;
}
