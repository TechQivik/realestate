import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, House, Minus, Plus, X } from 'lucide-react';

const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

// A property photo. Photos on Cloudinary are requested at the size they are shown, in the lightest format the
// browser supports. If that version cannot be loaded, the original is used.
export function Photo({ src, width, ...props }) {
  const [original, setOriginal] = useState(false);
  useEffect(() => { setOriginal(false); }, [src]);
  const sized = size => src.replace(CLOUDINARY, `$1f_auto,q_auto,c_limit,w_${size}/$2`);
  const resize = !original && CLOUDINARY.test(src);
  return <img {...props} src={resize ? sized(width) : src} srcSet={resize ? `${sized(width)} 1x, ${sized(width * 2)} 2x` : undefined} onError={() => setOriginal(true)} />;
}

// Shown when the owner has not added a photo.
export const NoPhoto = () => <div className="no-image"><House size={54} strokeWidth={1.3} /><span>Photo not added yet</span></div>;

// The 360° viewer. It loads only when it comes near the screen, because it is large.
export function Panorama({ image, title, rotate = false, wheel = true }) {
  const container = useRef(null);
  const [status, setStatus] = useState('waiting');
  useEffect(() => {
    let viewer, active = true;
    setStatus('waiting');
    const start = async () => {
      try {
        const [{ Viewer }, { AutorotatePlugin }] = await Promise.all([import('@photo-sphere-viewer/core'), import('@photo-sphere-viewer/autorotate-plugin'), import('@photo-sphere-viewer/core/index.css')]);
        if (!active) return;
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        viewer = new Viewer({
          container: container.current, panorama: image, navbar: ['autorotate', 'zoom', 'move', 'fullscreen'], defaultZoomLvl: 10, mousewheel: wheel,
          plugins: [[AutorotatePlugin, { autostartDelay: rotate && !still ? 800 : null, autostartOnIdle: false, autorotateSpeed: '1rpm' }]]
        });
        viewer.addEventListener('ready', () => active && setStatus('ready'), { once: true });
        viewer.addEventListener('panorama-error', () => active && setStatus('failed'), { once: true });
      } catch { if (active) setStatus('failed'); }
    };
    const near = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { near.disconnect(); start(); } }, { rootMargin: '200px' });
    near.observe(container.current);
    return () => { active = false; near.disconnect(); viewer?.destroy(); };
  }, [image]);
  return <div className="panorama" role="group" aria-label={`360° view of ${title}`}>
    <div className="panorama-canvas" ref={container} />
    {status === 'waiting' && <p className="panorama-message" role="status">Loading the 360° view…</p>}
    {status === 'failed' && <p className="panorama-message" role="alert">This 360° view could not be opened.</p>}
  </div>;
}

function useDialogKeys(keys) {
  const latest = useRef(keys);
  latest.current = keys;
  useEffect(() => {
    const press = e => latest.current[e.key]?.();
    document.addEventListener('keydown', press); document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', press); document.body.classList.remove('no-scroll'); };
  }, []);
}

export function PanoramaModal({ image, title, onClose }) {
  useDialogKeys({ Escape: onClose });
  return <div className="media-overlay panorama-overlay" role="dialog" aria-modal="true" aria-label={`${title} 360° view`} onClick={event => event.target === event.currentTarget && onClose()}>
    <button className="media-close" type="button" autoFocus aria-label="Close 360 view" onClick={onClose}><X size={22} /></button>
    <div className="panorama-heading"><strong>{title}</strong><span>Drag to look around. Pinch or scroll to zoom.</span></div>
    <Panorama image={image} title={title} />
  </div>;
}

export function PhotoLightbox({ images, start, title, onClose }) {
  const [index, setIndex] = useState(start), [zoom, setZoom] = useState(1);
  const move = step => { setZoom(1); setIndex(value => (value + step + images.length) % images.length); };
  useDialogKeys({ Escape: onClose, ArrowLeft: () => move(-1), ArrowRight: () => move(1) });
  return <div className="media-overlay" role="dialog" aria-modal="true" aria-label={`${title} photos`} onClick={event => event.target === event.currentTarget && onClose()}>
    <button className="media-close" type="button" autoFocus aria-label="Close photo" onClick={onClose}><X size={22} /></button>
    <div className="zoom-controls"><button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(.5, value - .25))}><Minus size={18} /></button><span>{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(3, value + .25))}><Plus size={18} /></button></div>
    <Photo className="lightbox-image" src={images[index]} width={1600} alt={`${title} photo ${index + 1}`} style={{ transform: `scale(${zoom})` }} />
    {images.length > 1 && <><button className="gallery-arrow previous" type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button><button className="gallery-arrow next" type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button></>}
    <p>{title} · {index + 1} of {images.length}</p>
  </div>;
}
