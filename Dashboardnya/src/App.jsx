import React, { useEffect, useState } from 'react';
import data from './data/data.json';
import mapPaths from './data/jabar_svg.json';
import Page1Overview from './components/Page1Overview.jsx';
import Page2Explore from './components/Page2Explore.jsx';
import Page3Recommend from './components/Page3Recommend.jsx';
import Page4Policy from './components/Page4Policy.jsx';
import SlidingToggle from './components/SlidingToggle.jsx';
import MethodologyModal from './components/MethodologyModal.jsx';

const TABS = [
  { value: 1, label: 'Overview' },
  { value: 2, label: 'Eksplorasi' },
  { value: 3, label: 'Rekomendasi Daerah' },
  { value: 4, label: 'Aksi Pemprov' }
];

export default function App() {
  const [page, setPage] = useState(1);
  const [selectedRegion, setSelectedRegion] = useState('Pangandaran');
  const [policyView, setPolicyView] = useState('matrix');
  const [exploreFocus, setExploreFocus] = useState(null);
  const [methodOpen, setMethodOpen] = useState(false);

  useEffect(() => {
    const targets = Array.from(
      document.querySelectorAll(
        '.page-stage .action-banner, .page-stage .p1-kpi-card, .page-stage .p2-control-bar, .page-stage .card, .page-stage .p4-na-spotlight'
      )
    );
    if (!targets.length) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach(el => el.classList.add('reveal-item', 'is-visible'));
      return undefined;
    }

    targets.forEach((el, idx) => {
      el.classList.add('reveal-item');
      el.style.setProperty('--reveal-delay', `${Math.min(idx * 55, 260)}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [page]);

  const handleGoExplore = (target = null) => {
    setExploreFocus(target ? { target, ts: Date.now() } : null);
    setPage(2);
  };

  const handleGoRecommend = (regionName) => {
    if (regionName) setSelectedRegion(regionName);
    setPage(3);
  };

  const handleGoPolicy = (regionName) => {
    if (regionName) {
      setSelectedRegion(regionName);
      setPolicyView('playbook');
    } else {
      setPolicyView('matrix');
    }
    setPage(4);
  };

  return (
    <div className="container">
      <header className="header">
        <div className="header-title">
          <h1>Pariwisata Jawa Barat <span className="title-muted">2025</span></h1>
          <p>
            Analisis ketimpangan kunjungan, kesiapan infrastruktur, dan potensi pengembangan pariwisata di {data.wasted_summary?.coverage_count ?? 27} Kabupaten/Kota Jawa Barat.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="method-btn" onClick={() => setMethodOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
            </svg>
            <span>Metodologi &amp; Data</span>
          </button>
          <SlidingToggle
            options={TABS}
            value={page}
            onChange={nextPage => {
              setExploreFocus(null);
              setPage(nextPage);
            }}
            sliderClassName="nav-slider"
            role="tablist"
            ariaLabel="Halaman Dashboard"
          />
        </div>
      </header>

      <div key={page} className="page-stage">
        {page === 1 && (
          <Page1Overview
            data={data}
            onGoExplore={handleGoExplore}
            onGoPolicy={() => handleGoPolicy()}
            onOpenMethod={() => setMethodOpen(true)}
          />
        )}
        {page === 2 && (
          <Page2Explore
            data={data}
            mapPaths={mapPaths}
            exploreFocus={exploreFocus}
            onClearExploreFocus={() => setExploreFocus(null)}
            onGoRecommend={handleGoRecommend}
            onGoPolicy={handleGoPolicy}
          />
        )}
        {page === 3 && (
          <Page3Recommend
            data={data}
            mapPaths={mapPaths}
            selectedRegion={selectedRegion}
            onSelectRegion={setSelectedRegion}
            onGoPolicy={handleGoPolicy}
            onOpenMethod={() => setMethodOpen(true)}
          />
        )}
        {page === 4 && (
          <Page4Policy
            data={data}
            selectedRegion={selectedRegion}
            onSelectRegion={setSelectedRegion}
            policyView={policyView}
            onChangePolicyView={setPolicyView}
          />
        )}
      </div>

      <MethodologyModal open={methodOpen} onClose={() => setMethodOpen(false)} data={data} />
    </div>
  );
}
