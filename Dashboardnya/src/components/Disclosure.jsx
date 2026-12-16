import React, { useState } from 'react';

export default function Disclosure({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  className = '',
  children
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (onToggle) onToggle(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };

  return (
    <div className={`disclosure ${isOpen ? 'open' : ''} ${className}`.trim()}>
      <button
        type="button"
        className="disclosure-trigger"
        aria-expanded={isOpen}
        onClick={handleToggle}
      >
        <div className="disclosure-head">
          <div className="disclosure-title">{title}</div>
          {subtitle && <div className="disclosure-sub">{subtitle}</div>}
        </div>
        <div className="disclosure-right">
          {badge && <span className="disclosure-badge">{badge}</span>}
          <span className="disclosure-chev" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </button>
      {isOpen && <div className="disclosure-body">{children}</div>}
    </div>
  );
}
