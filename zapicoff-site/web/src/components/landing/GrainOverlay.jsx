import React from 'react';

/**
 * Pure-SVG grain/noise overlay. No raster assets, no extra dependencies.
 * Rendered once, fixed-position, pointer-events none. The feTurbulence filter
 * produces a deterministic fractal noise — density and contrast tuned for a
 * subtle paper-grain feel over dark surfaces.
 */
export const GrainOverlay = () => (
  <svg
    className="grain-overlay"
    aria-hidden="true"
    xmlns="http://www.w3.org/2000/svg"
    width="100%"
    height="100%"
  >
    <filter id="grain-filter">
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.9"
        numOctaves="2"
        stitchTiles="stitch"
      />
      <feColorMatrix
        type="matrix"
        values="0 0 0 0 1
                0 0 0 0 1
                0 0 0 0 1
                0 0 0 0.55 0"
      />
    </filter>
    <rect width="100%" height="100%" filter="url(#grain-filter)" />
  </svg>
);
