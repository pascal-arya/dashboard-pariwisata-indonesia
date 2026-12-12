import React, { useState } from 'react';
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
  { value: 4, label: 'Aksi Pemerintah' }
];

export default function App() {
  const [page, setPage] = useState(1);
  const [selectedRegion, setSelectedRegion] = useState('Pangandaran');
  const [methodOpen, setMethodOpen] = useState(false);

  const handleGoRecommend = (regionName) => {
    if (regionName) setSelectedRegion(regionName);
    setPage(3);
  };

  const handleGoPolicy = (regionName) => {
    if (regionName) setSelectedRegion(regionName);
    setPage(4);
  };

  return (
    <div className="container">
      <header className="header">
        <div className="header-title">
          <h1>Pariwisata Jawa Barat <span className="title-muted">2025</span></h1>
          <p>
            Diagnosis ketimpangan kunjungan, kesiapan infrastruktur &amp; prioritas anggaran wisata di {data.wasted_summary?.coverage_count ?? 27} Kab/Kota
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
            onChange={setPage}
            sliderClassName="nav-slider"
            role="tablist"
            ariaLabel="Halaman Dashboard"
          />
        </div>
      </header>

      {page === 1 && (
        <Page1Overview
          data={data}
          onGoExplore={() => setPage(2)}
          onGoPolicy={() => handleGoPolicy()}
          onOpenMethod={() => setMethodOpen(true)}
        />
      )}
      {page === 2 && (
        <Page2Explore
          data={data}
          mapPaths={mapPaths}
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
        />
      )}

      <MethodologyModal open={methodOpen} onClose={() => setMethodOpen(false)} data={data} />
    </div>
  );
}
