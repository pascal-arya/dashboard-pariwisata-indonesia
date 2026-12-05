import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export default function SlidingToggle({
  options,
  value,
  onChange,
  sliderClassName = 'bench-slider',
  role,
  ariaLabel
}) {
  const [sliderStyle, setSliderStyle] = useState({ width: 0, transform: 'translateX(0px)' });
  const btnRefs = useRef({});

  const updateSlider = () => {
    const el = btnRefs.current[value];
    if (!el) return;
    setSliderStyle({
      width: `${el.offsetWidth}px`,
      transform: `translateX(${el.offsetLeft}px)`
    });
  };

  useLayoutEffect(() => {
    updateSlider();
  }, [value, options]);

  useEffect(() => {
    window.addEventListener('resize', updateSlider);
    return () => window.removeEventListener('resize', updateSlider);
  }, [value]);

  return (
    <div className="bench-toggle" role={role} aria-label={ariaLabel}>
      <span className={sliderClassName} style={sliderStyle} />
      {options.map(opt => (
        <button
          key={opt.value}
          ref={el => { btnRefs.current[opt.value] = el; }}
          type="button"
          className={`bench-btn ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
