import { useEffect, useRef, useState } from 'react';
import { Building2, Calculator, ChevronDown, ExternalLink, FileText, Heart, History, KeyRound, LayoutList, LogIn, LogOut, Mail, MapPin, Menu, PenLine, PiggyBank, Rotate3d, Search, ShieldCheck, Sparkles, TrendingUp, User, Wallet, X } from 'lucide-react';
import { Panorama } from './property-media.jsx';
import { nameOf, shortArea } from './property.jsx';
import logo from './assets/logo.webp';

export const Logo = ({ href = '#top', onClick }) => <a className="logo" href={href} onClick={onClick}><img src={logo} width="560" height="147" alt="Real Estate" /></a>;

// A button with a panel that closes on an outside click, on Escape, and after a choice.
function Dropdown({ label, name, className = '', children }) {
  const [open, setOpen] = useState(false), root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!root.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className={`menu ${className}`} ref={root}>
    <button className="link" type="button" aria-expanded={open} aria-label={name} onClick={() => setOpen(!open)}>{label}</button>
    {open && <div className="menu-panel" onClick={() => setOpen(false)}>{children}</div>}
  </div>;
}

const SERVICES = [
  ['AI search', 'AI search', Sparkles], ['Price estimate', 'Price estimate', TrendingUp], ['EMI compare', 'Loan & EMI', Wallet], ['Home Fit', 'What can I afford?', PiggyBank],
  ['RERA check', 'RERA check', ShieldCheck], ['Rental ROI', 'Rental yield', Calculator], ['Document helper', 'Document helper', FileText], ['Listing writer', 'Listing writer', PenLine], ['Rent manager', 'Rent manager', KeyRound]
];

export function SiteHeader({ user, saved, viewed, onBrowse, onTool, onSearch, onShow, onLeads, onLogin, onLogout, onPost, onHome }) {
  const [open, setOpen] = useState(false);
  const then = fn => () => { setOpen(false); fn(); };
  return <header className="site-header">
    <button className="icon-button nav-toggle" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    <Logo onClick={then(onHome)} />
    <nav className={open ? 'open' : ''} aria-label="Main">
      <button className="link" onClick={then(() => onBrowse('Buy'))}>Buy</button>
      <button className="link" onClick={then(() => onBrowse('Rent'))}>Rent</button>
      <button className="link" onClick={then(onPost)}>Sell</button>
      <button className="link" onClick={then(() => onBrowse('Plot'))}>Plots</button>
      <button className="link" onClick={then(() => onBrowse('Commercial'))}>Commercial</button>
      <Dropdown label={<>Services <ChevronDown size={16} /></>} className="services-menu">
        {SERVICES.map(([tool, label, Icon]) => <button key={tool} type="button" onClick={then(() => onTool(tool))}><Icon size={18} />{label}</button>)}
      </Dropdown>
    </nav>
    <div className="header-actions">
      <button className="icon-button header-search" type="button" aria-label="Search properties" onClick={then(onSearch)}><Search /></button>
      <Dropdown name="My account" className="account" label={user ? <span className="avatar">{user.email[0].toUpperCase()}</span> : <span className="avatar guest"><User size={19} /></span>}>
        {user && <small>{user.email}</small>}
        <a href="#my-listings"><LayoutList size={18} />My listings</a>
        <button type="button" onClick={onLeads}><Mail size={18} />Contacted properties</button>
        <button type="button" onClick={() => onShow('saved')}><Heart size={18} />Shortlisted ({saved})</button>
        <button type="button" onClick={() => onShow('viewed')}><History size={18} />Viewed ({viewed})</button>
        <hr />
        <a href="/admin"><Building2 size={18} />Business admin</a>
        <a href="/superadmin"><ShieldCheck size={18} />Superadmin</a>
        <hr />
        {user ? <button type="button" onClick={onLogout}><LogOut size={18} />Log out</button> : <button type="button" onClick={onLogin}><LogIn size={18} />Log in</button>}
      </Dropdown>
      <button className="list-property" onClick={then(onPost)}>List Property</button>
    </div>
  </header>;
}

const TILES = [
  ['360', '360°', 'Virtual tours', Rotate3d, 'blue'], ['AI search', 'AI', 'Property search', Sparkles, 'violet'], ['Price estimate', 'Valuation', '& price insights', TrendingUp, 'red'],
  ['EMI compare', 'Loan', '& EMI', Wallet, 'green'], ['RERA check', 'RERA', 'Number check', ShieldCheck, 'sky'], ['Home Fit', 'Budget', 'What can I afford?', PiggyBank, 'amber']
];
export const FeatureTiles = ({ onTours, onTool }) => <section className="tiles" aria-label="Explore our services">
  {TILES.map(([id, title, text, Icon, tone]) => <button key={id} type="button" className="tile" onClick={() => id === '360' ? onTours() : onTool(id)}>
    <span className={`tile-icon ${tone}`}><Icon size={28} strokeWidth={1.9} /></span><strong>{title}</strong><span>{text}</span>
  </button>)}
</section>;

export const SellBanner = ({ onPost }) => <section className="sell-banner">
  <div><h2>Selling or renting out a property?</h2><p>Add photos and a 360° view, and buyers can enquire as soon as your listing is approved.</p></div>
  <button type="button" onClick={onPost}>List your property</button>
</section>;

export const SiteFooter = ({ onHome, onBrowse, onTool, onPost }) => <footer className="site-footer">
  <div className="footer-columns">
    <div className="footer-brand"><Logo onClick={onHome} /><p>Homes, plots and commercial property across Tamil Nadu.</p></div>
    <div><h3>Explore</h3>{[['Buy', 'Homes for sale'], ['Rent', 'Homes for rent'], ['Plot', 'Plots'], ['Commercial', 'Commercial']].map(([tab, label]) => <button key={tab} type="button" onClick={() => onBrowse(tab)}>{label}</button>)}</div>
    <div><h3>Services</h3>{SERVICES.slice(0, 5).map(([tool, label]) => <button key={tool} type="button" onClick={() => onTool(tool)}>{label}</button>)}</div>
    <div><h3>Owners</h3><button type="button" onClick={onPost}>List a property</button><a href="#my-listings">My listings</a><a href="/admin">Business admin</a><a href="https://rera.tn.gov.in/" target="_blank" rel="noreferrer">TNRERA website <ExternalLink size={14} /></a></div>
  </div>
  <p className="footer-note">TechQivik Real Estate</p>
</footer>;

// Shows one home's real 360° photo, turning slowly, so visitors can try it without searching.
export const TourBanner = ({ property, onOpen, onTours }) => <section className="tour-banner">
  <div className="tour-copy"><span className="eyebrow"><Rotate3d size={18} />360° virtual tour</span><h2>Step inside before you visit</h2>
    <p>This is {nameOf(property)} in {shortArea(property.area)}. Drag the picture to look around the room.</p>
    <div><button type="button" onClick={onOpen}>Open full screen</button><a href={`#property/${property._id}`}>View this home</a></div>
    <button className="tour-more" type="button" onClick={onTours}>See every home with a 360° tour</button></div>
  <Panorama image={property.panorama} title={nameOf(property)} rotate wheel={false} />
</section>;

const CITIES = ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Erode', 'Vellore', 'Thoothukudi', 'Thanjavur', 'Dindigul', 'Hosur'];
export function CityLinks({ properties, onCity }) {
  const cities = CITIES.map(name => [name, properties.filter(p => p.area.toLowerCase().includes(name.toLowerCase())).length]).filter(([, count]) => count).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (cities.length < 2) return null;
  return <section className="cities"><h2>Explore by city</h2><div>{cities.map(([name, count]) => <button key={name} type="button" onClick={() => onCity(name)}><span className="tile-icon blue"><MapPin size={22} /></span><span><strong>{name}</strong><small>{count} {count === 1 ? 'property' : 'properties'}</small></span></button>)}</div></section>;
}
