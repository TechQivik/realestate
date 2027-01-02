import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
export function Place({ name, required, initial = '', placeholder = 'Search Tamil Nadu locality or full address' }) {
  const [text, setText] = useState(initial), [hits, setHits] = useState([]);
  const root = useRef(null), timer = useRef(null);
  useEffect(() => {
    const closeOutside = e => { if (!root.current?.contains(e.target)) setHits([]); };
    document.addEventListener('pointerdown', closeOutside);
    return () => { document.removeEventListener('pointerdown', closeOutside); clearTimeout(timer.current); };
  }, []);
  function type(v) {
    setText(v); clearTimeout(timer.current);
    if (v.trim().length < 3) return setHits([]);
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`https://photon.komoot.io/api/?limit=25&bbox=76.2,8.0,80.4,13.6&q=${encodeURIComponent(v.trim())}`);
        if (!r.ok) return setHits([]);
        const d = await r.json();
        setHits(d.features.map(f => f.properties).filter(p => p.state === 'Tamil Nadu').slice(0, 10));
      } catch { setHits([]); }
    }, 400);
  }
  const address = p => [...new Set([p.name, p.street, p.city, p.county, p.state, p.postcode, p.country].filter(Boolean).map(s => String(s).trim()).filter(Boolean))].join(', ');
  return <label className="place" ref={root}><span>Locality</span><MapPin size={18} />
    <input name={name} value={text} required={required} autoComplete="off" placeholder={placeholder} onChange={e => type(e.target.value)} />
    {hits.length > 0 && <span className="hits">{hits.map((h, i) => <button type="button" key={`${h.osm_id || h.name}-${i}`} onClick={() => { setText(address(h)); setHits([]); }}>
      <b>{address(h)}</b></button>)}</span>}
  </label>;
}

const TOOLS = {
  'AI search': ['q'], 'Home Fit': ['income', 'downPayment', 'area'], 'EMI compare': ['loanAmount', 'tenureYears'], 'Rental ROI': ['purchasePrice', 'monthlyRent', 'maintenance', 'vacancyMonths'], 'RERA check': ['reraNumber'], 'For you': [], 'Assistant': ['text'], 'Listing writer': ['area', 'bhk', 'price'],
  'Price estimate': ['area', 'bhk'], 'Document helper': ['text'], 'Rent manager': ['tenant', 'property', 'amount'], 'Fraud check': [] };
const LABEL = { q: 'Describe the home you want', text: 'Paste document text (up to 8,000 characters)', area: 'Locality', bhk: 'Bedrooms', price: 'Price (lakh)', income: 'Household take-home income / month (₹)', downPayment: 'Available down payment (₹ lakh)', loanAmount: 'Loan amount (₹ lakh)', tenureYears: 'Loan tenure (years)', purchasePrice: 'Property purchase price (₹ lakh)', monthlyRent: 'Expected monthly rent (₹)', maintenance: 'Monthly maintenance (₹, optional)', vacancyMonths: 'Vacant months per year (optional)', reraNumber: 'TNRERA registration number', tenant: 'Tenant name', property: 'Property', amount: 'Monthly rent' };
const PATH = { 'Assistant': 'chat', 'Listing writer': 'describe', 'Price estimate': 'estimate', 'Document helper': 'document' };
const BANK_RATES = [
  { name: 'Axis Bank', rate: 8.4, range: '8.40%-9.80%', url: 'https://www.axis.bank.in/loans/home-loan/interest-rates-charges' },
  { name: 'ICICI Bank', rate: 9.25, range: '9.25%-10.55%', url: 'https://www.icici.bank.in/personal-banking/loans/home-loan/interest-rates' }
];
const RERA_REGISTRIES = { Building: 'https://rera.tn.gov.in/registered-building/tn', Layout: 'https://rera.tn.gov.in/registered-layout/tn' };

export function Tools({ tab, setTab, call, user, saved, show, onLogin }) {
  const [out, setOut] = useState(''), [rents, setRents] = useState([]);
  const [bankRates, setBankRates] = useState(BANK_RATES), [newBank, setNewBank] = useState(''), [newRate, setNewRate] = useState(''), [emiResults, setEmiResults] = useState([]), [reraResult, setReraResult] = useState(null);
  const loadRents = async () => setRents(await call('/rents') || []);
  useEffect(() => { setOut(''); setReraResult(null); if (tab === 'Rent manager' && user) loadRents(); }, [tab]);
  async function run(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    setOut(''); setReraResult(null);
    if (tab === 'EMI compare') {
      const amount = Number(v.loanAmount), months = Number(v.tenureYears) * 12;
      if (!(amount > 0) || !(months >= 12 && months <= 360)) { setOut('Enter a loan amount and tenure between 1 and 30 years.'); return; }
      setEmiResults(bankRates.filter(bank => Number(bank.rate) > 0).map(bank => {
        const monthlyRate = Number(bank.rate) / 1200, factor = (1 + monthlyRate) ** months;
        const monthly = amount * 100000 * monthlyRate * factor / (factor - 1);
        return { ...bank, monthly, totalInterest: monthly * months - amount * 100000 };
      }).sort((a, b) => a.monthly - b.monthly));
      setOut(`Indicative EMI comparison for ₹${amount} lakh over ${months / 12} years. Actual bank offers depend on credit score, income, loan size, and product.`);
      return;
    }
    if (tab === 'Rental ROI') {
      const cost = Number(v.purchasePrice) * 100000, rent = Number(v.monthlyRent), maintenance = Number(v.maintenance || 0), vacancy = Math.min(11, Math.max(0, v.vacancyMonths === '' ? 1 : Number(v.vacancyMonths)));
      if (!(cost > 0) || !(rent > 0) || maintenance < 0 || !Number.isFinite(vacancy)) { setOut('Enter a valid purchase price and rent.'); return; }
      const gross = rent * 12 / cost * 100, annualNet = Math.max(0, rent * (12 - vacancy) - maintenance * 12), net = annualNet / cost * 100;
      setOut(`Gross rental yield: ${gross.toFixed(2)}% per year. Indicative net yield: ${net.toFixed(2)}% after ₹${maintenance.toLocaleString('en-IN')}/month maintenance and ${vacancy} vacant month(s). Excludes taxes, repairs, financing, and transaction costs.`);
      return;
    }
    if (tab === 'RERA check') {
      const number = String(v.reraNumber || '').trim().toUpperCase(), match = number.match(/^TN\/\d{1,2}\/(BUILDING|LAYOUT)\/\d{4}\/\d{4}$/);
      if (!match) { setOut('That number does not match the sample TNRERA format. Check it on the official portal.'); return; }
      const type = match[1] === 'LAYOUT' ? 'Layout' : 'Building';
      setReraResult({ number, type, url: RERA_REGISTRIES[type] });
      setOut('Number format looks valid. TechQivik cannot confirm registration or current status; verify the project name, promoter, status, and validity in the official register.');
      return;
    }
    if (tab === 'Home Fit') {
      const income = Number(v.income), downPayment = Number(v.downPayment), monthlyRate = 0.085 / 12, months = 20 * 12;
      const paymentPerLakh = 100000 * monthlyRate / (1 - (1 + monthlyRate) ** -months);
      const maxBudget = downPayment + income * 0.3 / paymentPerLakh;
      if (!(income > 0) || downPayment < 0 || !Number.isFinite(maxBudget)) { setOut('Enter valid income and down-payment values.'); return; }
      const params = new URLSearchParams(v.area ? { area: v.area } : {});
      const properties = await call('/properties?' + params) || [];
      const fits = properties.filter(p => p.listing !== 'Rent' && p.price <= maxBudget).sort((a, b) => a.price - b.price);
      show(fits, 'Homes that fit your budget');
      setOut(`${fits.length} approved homes fit an estimated purchase budget up to ₹${Math.floor(maxBudget)} lakh. Estimate assumes 30% of take-home income for EMI, 8.5% interest, and a 20-year loan; actual eligibility and costs vary.`);
      return;
    }
    if (tab === 'AI search' || tab === 'For you') {
      const l = tab === 'AI search' ? await call('/ai/search?q=' + encodeURIComponent(v.q)) : await call('/ai/recommend', 'POST', { saved });
      if (l) { show(l, tab === 'For you' ? 'Suggested for you' : 'AI search results'); setOut(`${l.length} homes shown in the list above.${tab === 'For you' && !l.length ? ' Save a home to get suggestions.' : ''}`); }
    } else if (!user) setOut('Please log in to use this tool.');
    else if (tab === 'Rent manager') { if (await call('/rents', 'POST', v)) loadRents(); }
    else {
      const d = tab === 'Fraud check' ? await call('/fraud') : await call('/ai/' + PATH[tab], 'POST', v);
      if (d) setOut(d.answer + (d.confidence ? ` Confidence: ${d.confidence}; ${d.comparables} comparables.` : ''));
    }
  }
  return <section className="tools" id="services">
    <h2>Property services</h2><p className="muted">Search by description, estimate a price, compare loans and check a RERA number.</p>
    <div className="tabs">{Object.keys(TOOLS).filter(t => t !== 'Fraud check' || user?.role === 'admin').map(t =>
      <button key={t} className={t === tab ? '' : 'ghost'} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
    {!user && !['AI search', 'Home Fit', 'EMI compare', 'Rental ROI', 'RERA check', 'For you'].includes(tab) ? <div className="tool-login"><p>Sign in to use {tab.toLowerCase()}.</p><button type="button" onClick={onLogin}>Log in</button></div> : <form key={tab} onSubmit={run}>
      {TOOLS[tab].map(f => f === 'area' ? <Place key={f} name={f} required={tab !== 'Home Fit'} /> : f === 'text' ? <textarea key={f} name={f} rows="3" maxLength={8000} required placeholder={LABEL[f]} /> : <input key={f} name={f} type={['bhk', 'price', 'income', 'downPayment', 'loanAmount', 'tenureYears', 'purchasePrice', 'monthlyRent', 'maintenance', 'vacancyMonths'].includes(f) ? 'number' : 'text'} min={['bhk', 'price', 'income', 'loanAmount', 'tenureYears', 'purchasePrice', 'monthlyRent'].includes(f) ? 1 : 0} max={f === 'tenureYears' ? 30 : f === 'vacancyMonths' ? 11 : undefined} step="any" required={!['Home Fit', 'Rental ROI'].includes(tab) || !['area', 'maintenance', 'vacancyMonths'].includes(f)} placeholder={LABEL[f]} />)}
      <button className="accent">{tab === 'Rent manager' ? 'Add tenant' : tab === 'EMI compare' ? 'Compare EMI' : tab === 'Rental ROI' ? 'Calculate yield' : tab === 'RERA check' ? 'Check format' : 'Go'}</button>
    </form>}
    {tab === 'EMI compare' && <div className="lender-tools"><h3>Lender rates</h3><div className="lender-list">{bankRates.map((bank, i) => <div className="lender-row" key={bank.name}><label>{bank.name}<input aria-label={`${bank.name} ROI percent`} type="number" min="1" max="30" step="0.01" value={bank.rate} onChange={e => setBankRates(rows => rows.map((row, index) => index === i ? { ...row, rate: e.target.value } : row))} /></label>{bank.range ? <a href={bank.url} target="_blank" rel="noreferrer">Published range {bank.range} · Dec 2026 · Official rate ↗</a> : <button type="button" className="remove-lender" onClick={() => setBankRates(rows => rows.filter((_, index) => index !== i))}>Remove</button>}</div>)}</div>
      <form className="add-lender" onSubmit={e => { e.preventDefault(); if (!newBank.trim() || !(Number(newRate) > 0)) return; setBankRates(rows => [...rows, { name: newBank.trim(), rate: Number(newRate) }]); setNewBank(''); setNewRate(''); }}><input aria-label="Other bank name" placeholder="Other bank / lender" value={newBank} onChange={e => setNewBank(e.target.value)} required /><input aria-label="Quoted annual ROI" type="number" min="1" max="30" step="0.01" placeholder="Quoted ROI %" value={newRate} onChange={e => setNewRate(e.target.value)} required /><button>Add lender</button></form>
      {emiResults.length > 0 && <div className="emi-results"><h3>Estimated comparison</h3><div className="scroll"><table><thead><tr><th>Lender</th><th>ROI used</th><th>Monthly EMI</th><th>Total interest</th></tr></thead><tbody>{emiResults.map(bank => <tr key={bank.name}><td>{bank.name}</td><td>{Number(bank.rate).toFixed(2)}%</td><td>₹{Math.round(bank.monthly).toLocaleString('en-IN')}</td><td>₹{Math.round(bank.totalInterest).toLocaleString('en-IN')}</td></tr>)}</tbody></table></div></div>}
      <p className="tool-disclaimer">Published rates are indicative starting points, not offers. Axis rate range includes multiple loan variants; ICICI rates vary by slab and borrower profile. Confirm the current rate, fees, and eligibility with each lender.</p></div>}
    {tab === 'RERA check' && <div className="rera-links"><a href={RERA_REGISTRIES.Building} target="_blank" rel="noreferrer">Official building-project register ↗</a><a href={RERA_REGISTRIES.Layout} target="_blank" rel="noreferrer">Official layout register ↗</a></div>}
    {out && <p role="status">{out}</p>}
    {tab === 'Price estimate' && out && <p className="tool-disclaimer">Indicative comparison only, not a formal valuation. Ask a qualified property valuer before making a final decision.</p>}
    {tab === 'Document helper' && out && <p className="tool-disclaimer">AI guidance only, not legal advice. Have the original documents verified by a qualified property lawyer.</p>}
    {reraResult && <p className="rera-result">{reraResult.number} · {reraResult.type} <a href={reraResult.url} target="_blank" rel="noreferrer">Search official TNRERA register ↗</a></p>}
    {tab === 'Rent manager' && user && rents.map(r => <p key={r._id}>{r.tenant}, {r.property}, ₹{r.amount}{' '}
      {r.paid.includes(new Date().toISOString().slice(0, 7)) ? <b>Paid this month</b> : <button onClick={async () => { await call('/rents/' + r._id, 'PATCH'); loadRents(); }}>Mark paid</button>}</p>)}
  </section>;
}
