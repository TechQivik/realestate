import { useEffect, useRef, useState } from 'react';

export function PanoramaModal({ image, title, onClose }) {
  const container = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let viewer;
    let active = true;
    setError('');
    Promise.all([import('@photo-sphere-viewer/core'), import('@photo-sphere-viewer/core/index.css')])
      .then(([{ Viewer }]) => {
        if (!active) return;
        viewer = new Viewer({
          container: container.current,
          panorama: image,
          caption: title,
          navbar: ['zoom', 'fullscreen']
        });
      })
      .catch(() => setError('This panorama could not be opened.'));
    return () => {
      active = false;
      viewer?.destroy();
    };
  }, [image, title]);
  return <div className="media-overlay panorama-overlay" role="dialog" aria-modal="true" aria-label={`${title} 360 degree view`} onClick={event => event.target === event.currentTarget && onClose()}>
    <button className="media-close" type="button" aria-label="Close 360 view" onClick={onClose}>×</button>
    <div className="panorama-heading"><strong>{title}</strong><span>Drag to look around · use scroll to zoom</span></div>
    <div className="panorama-canvas" ref={container} />
    {error && <p className="panorama-error">{error}</p>}
  </div>;
}
