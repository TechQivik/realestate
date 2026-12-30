import { useEffect, useRef, useState } from 'react';
import { Place } from './extra.jsx';
export const price = p => p.listing === 'Rent' ? `₹${p.price.toLocaleString('en-IN')}/month` : p.price >= 100 ? `₹${+(p.price / 100).toFixed(2)} Cr` : `₹${p.price} Lakh`;
const SALE = [5, 10, 20, 30, 40, 50, 60, 75, 90, 100, 150, 200, 300, 500, 1000];
const RENT = [5000, 8000, 10000, 15000, 20000, 30000, 50000, 100000];

export function SearchBar({ onSearch }) {
  const [tab, setTab] = useState('Buy'), [types, setTypes] = useState([]), [bhks, setBhks] = useState([]);
  const [min, setMin] = useState(''), [max, setMax] = useState(''), [open, setOpen] = useState('');
  const typePanel = useRef(null), budgetPanel = useRef(null);
  useEffect(() => {
    const closeOutside = e => setOpen(current => current === 'type' && !typePanel.current?.contains(e.target) || current === 'money' && !budgetPanel.current?.contains(e.target) ? '' : current);
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);
  const listing = tab === 'Rent' ? 'Rent' : 'Sale', fixed = tab === 'Plot' || tab === 'Commercial';
  const toggle = (set, v) => set(a => a.includes(v) ? a.filter(x => x !== v) : [...a, v]);
  const chip = (set, sel, v, label = v) => <button type="button" key={v} className={sel.includes(v) ? 'chip on' : 'chip'} onClick={() => toggle(set, v)}>{label}</button>;
  const fmt = v => price({ listing, price: +v });
  function go(e) {
    e.preventDefault(); setOpen('');
    const q = { listing, area: new FormData(e.target).get('area'), types: fixed ? tab : types.join(','), bhks: fixed ? '' : bhks.join(','), min, max };
    onSearch(Object.fromEntries(Object.entries(q).filter(([, v]) => v)));
  }
  const pick = (value, set, label) => <select aria-label={label} value={value} onChange={e => set(e.target.value)}><option value="">{label}</option>{(listing === 'Rent' ? RENT : SALE).map(v => <option key={v} value={v}>{fmt(v)}</option>)}</select>;

  return <div className="finder">
    <div className="kinds">{['Buy', 'Rent', 'Plot', 'Commercial'].map(t => <button type="button" key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); setMin(''); setMax(''); setOpen(''); }}>{t}</button>)}</div>
    <form className="search" onSubmit={go}>
      <Place name="area" />
      <div className="drop" ref={typePanel}><button type="button" disabled={fixed} onClick={() => setOpen(open === 'type' ? '' : 'type')}>{fixed ? tab : types.length || bhks.length ? `${types.length + bhks.length} selected` : 'Property type'} ▾</button>
        {open === 'type' && <div className="panel"><b>Type</b><div>{['Flat', 'House/Villa'].map(t => chip(setTypes, types, t))}</div><b>Bedrooms</b><div>{[1, 2, 3, 4, 5, 6].map(n => chip(setBhks, bhks, n, n === 6 ? '5+ BHK' : `${n} BHK`))}</div></div>}</div>
      <div className="drop" ref={budgetPanel}><button type="button" onClick={() => setOpen(open === 'money' ? '' : 'money')}>{min || max ? `${min ? fmt(min) : 'Any'} - ${max ? fmt(max) : 'Any'}` : 'Budget'} ▾</button>
        {open === 'money' && <div className="panel">{pick(min, setMin, 'Min price')}{pick(max, setMax, 'Max price')}<small>Or type {listing === 'Rent' ? 'rupees per month' : 'an amount in lakhs'}:</small>
          <input type="number" min="0" placeholder="Minimum" value={min} onChange={e => setMin(e.target.value)} /><input type="number" min="0" placeholder="Maximum" value={max} onChange={e => setMax(e.target.value)} /></div>}</div>
      <button className="accent">Search</button>
    </form>
  </div>;
}
