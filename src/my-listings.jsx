import { useEffect, useState } from 'react';
import { price } from './search.jsx';

const STATUS = {
  draft: ['Draft', 'Only you can see this. Finish it and submit it for approval.'],
  pending: ['Waiting for approval', 'It will appear on the site once it is approved.'],
  approved: ['Live', 'Buyers can see this listing and enquire.'],
  rejected: ['Not approved', 'Edit the listing and submit it again.']
};
const date = value => value && new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function MyListings({ user, call, version, onLogin, onPost, onEdit }) {
  const [listings, setListings] = useState(null), [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(null), [removing, setRemoving] = useState(false);
  const load = async () => {
    setFailed(false);
    const rows = await call('/mine');
    if (rows) setListings(rows); else setFailed(true);
  };
  useEffect(() => { if (user) load(); }, [version]);
  const remove = async listing => {
    setRemoving(true);
    if (await call(`/mine/${listing._id}`, 'DELETE')) setListings(rows => rows.filter(row => row._id !== listing._id));
    setRemoving(false); setConfirming(null);
  };

  if (!user) return <main className="my-listings"><h1>My listings</h1><p>Log in to see and manage the properties you have posted.</p><button onClick={onLogin}>Log in</button></main>;
  return <main className="my-listings">
    <div className="bar"><h1>My listings</h1><button onClick={onPost}>Add a property</button></div>
    {failed && <p role="alert">Your listings could not be loaded. <button className="ghost" onClick={load}>Try again</button></p>}
    {!listings && !failed && <p>Loading your listings…</p>}
    {listings?.length === 0 && <p>You have not posted a property yet. You can save a draft and finish it later.</p>}
    <ul>{listings?.map(listing => {
      const [label, help] = STATUS[listing.status] ?? [listing.status, ''], name = listing.title || 'Untitled draft';
      return <li key={listing._id}>
        {listing.images?.[0] ? <img src={listing.images[0]} alt="" loading="lazy" /> : <div className="no-photo">No photo</div>}
        <div className="listing-info">
          <span className={`listing-status ${listing.status}`}>{label}</span>
          <h2>{name}</h2>
          <p>{[listing.price && price(listing), listing.bhk ? `${listing.bhk} BHK` : '', listing.type, listing.listing === 'Rent' ? 'For rent' : 'For sale', listing.area].filter(Boolean).join(' · ')}</p>
          {listing.status === 'rejected' && listing.rejectionReason && <p className="listing-reason"><b>Reason:</b> {listing.rejectionReason}</p>}
          <p className="muted">{help}{listing.updatedAt && ` Updated ${date(listing.updatedAt)}.`}</p>
        </div>
        <div className="listing-actions">{confirming === listing._id ? <>
          <span>{listing.status === 'draft' ? 'Delete this draft?' : 'Remove this listing?'}</span>
          <button className="remove" disabled={removing} onClick={() => remove(listing)}>Yes, remove</button>
          <button className="ghost" disabled={removing} onClick={() => setConfirming(null)}>Keep</button>
        </> : <>
          <button aria-label={`Edit ${name}`} onClick={() => onEdit(listing)}>{listing.status === 'draft' ? 'Continue' : 'Edit'}</button>
          <button className="ghost" aria-label={`Remove ${name}`} onClick={() => setConfirming(listing._id)}>Remove</button>
        </>}</div>
      </li>;
    })}</ul>
  </main>;
}
