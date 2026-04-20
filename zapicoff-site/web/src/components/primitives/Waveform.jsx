import React from 'react';

/**
 * Inline waveform SVG motif. Reused across landing + cabinet as a brand element.
 * Pure CSS animation, pausable via prefers-reduced-motion.
 */
export const Waveform = ({ bars = 24, variant = 'default', style }) => {
  const items = Array.from({ length: bars });
  const className = variant === 'muted' ? 'waveform waveform--muted'
    : variant === 'accent' ? 'waveform waveform--accent'
    : 'waveform';
  return (
    <div className={className} style={style} aria-hidden="true">
      {items.map((_, index) => {
        // Deterministic sine-like heights so SSR/CSR agree.
        const base = 14 + Math.round(Math.sin((index / bars) * Math.PI * 3) * 10 + Math.sin(index * 1.3) * 6);
        return (
          <span
            key={index}
            className="waveform__bar"
            style={{
              height: `${Math.max(6, Math.min(32, base))}px`,
              animationDelay: `${index * 60}ms`
            }}
          />
        );
      })}
    </div>
  );
};
