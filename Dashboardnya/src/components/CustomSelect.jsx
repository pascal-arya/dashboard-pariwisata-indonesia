import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function CustomSelect({
  id,
  value,
  options = [],
  groups,
  onChange,
  ariaLabel,
  fullWidth = false,
  columns = 1
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, minWidth: 220 });
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const flatOptions = useMemo(() => {
    if (groups && groups.length > 0) {
      return groups.flatMap(g => g.options || []);
    }
    return options;
  }, [groups, options]);

  const selected = flatOptions.find(o => o.value === value) || flatOptions[0];

  const updatePos = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const desiredMin = columns > 1 ? Math.max(rect.width, columns * 145) : Math.max(220, rect.width);
    const maxLeft = Math.max(12, window.innerWidth - desiredMin - 16);
    setMenuPos({
      top: rect.bottom + 6,
      left: Math.min(rect.left, maxLeft),
      minWidth: desiredMin
    });
  };

  useLayoutEffect(() => {
    if (open) updatePos();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inWrap && !inMenu) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const renderItem = (opt) => {
    const isSel = opt.value === value;
    return (
      <button
        key={opt.value}
        type="button"
        role="option"
        aria-selected={isSel}
        className={`cselect-item ${isSel ? 'selected' : ''}`}
        onClick={() => {
          onChange(opt.value);
          setOpen(false);
        }}
      >
        <div className="cselect-item-main">
          <div className="cselect-item-top">
            {opt.dot && <span className="cselect-dot" style={{ background: opt.dot }} />}
            <span>{opt.label}</span>
          </div>
          {opt.sub && <div className="cselect-item-sub">{opt.sub}</div>}
        </div>
        {isSel && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>
    );
  };

  return (
    <div className={`cselect ${open ? 'open' : ''} ${fullWidth ? 'full' : ''}`.trim()} ref={wrapRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="cselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen(v => !v)}
      >
        <span className="cselect-val">
          {selected?.dot && <span className="cselect-dot" style={{ background: selected.dot }} />}
          <span>{selected?.label}</span>
          {selected?.sub && <span className="cselect-trigger-sub">&middot; {selected.sub}</span>}
        </span>
        <span className="cselect-chev" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          className="cselect-menu"
          role="listbox"
          aria-label={ariaLabel}
          style={{
            position: 'fixed',
            top: `${menuPos.top}px`,
            left: `${menuPos.left}px`,
            minWidth: `${menuPos.minWidth}px`,
            zIndex: 9999
          }}
        >
          {groups && groups.length > 0 ? (
            groups.map(g => (
              <div key={g.label} className="cselect-group">
                <div className="cselect-group-lbl">{g.label}</div>
                <div
                  style={
                    columns > 1
                      ? { display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 4 }
                      : undefined
                  }
                >
                  {g.options.map(renderItem)}
                </div>
              </div>
            ))
          ) : (
            <div
              style={
                columns > 1
                  ? { display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 4 }
                  : undefined
              }
            >
              {options.map(renderItem)}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
