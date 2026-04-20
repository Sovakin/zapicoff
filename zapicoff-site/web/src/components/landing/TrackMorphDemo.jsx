import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

const LOOP = 9;
const TIMES = [0, 0.17, 0.22, 0.33, 0.5, 0.83, 1];

const scanlineAnim = {
  y: ['-8%', '-8%', '120%', '-8%', '-8%', '-8%', '-8%']
};
const scanlineTransition = {
  duration: LOOP,
  repeat: Infinity,
  times: TIMES,
  ease: 'linear'
};

const coverOriginalAnim = {
  opacity: [1, 1, 1, 0, 0, 1, 1],
  scale: [1, 1, 1, 0.96, 0.96, 1, 1]
};
const coverReplacedAnim = {
  opacity: [0, 0, 0, 1, 1, 0, 0],
  scale: [1.04, 1.04, 1.04, 1, 1, 1.04, 1.04]
};

const rowOriginalAnim = {
  opacity: [1, 1, 1, 0, 0, 1, 1],
  y: [0, 0, 0, -8, -8, 0, 0]
};
const rowReplacedAnim = {
  opacity: [0, 0, 0, 1, 1, 0, 0],
  y: [8, 8, 8, 0, 0, 8, 8]
};

const badgeAnim = {
  opacity: [0, 0, 0, 1, 1, 0, 0],
  y: [-4, -4, -4, 0, 0, -4, -4]
};

const waveBars = Array.from({ length: 60 }, (_, i) => {
  const base = 0.5 + Math.sin((i / 60) * Math.PI * 4) * 0.35 + Math.sin(i * 1.7) * 0.18;
  return Math.max(0.2, Math.min(1, Math.abs(base)));
});

const transitionLinear = { duration: LOOP, repeat: Infinity, times: TIMES, ease: 'linear' };

/**
 * Original album cover — AI-generated mainstream-looking halftone sunburst.
 * Deliberately polished / impersonal: this is the "what everyone else hears"
 * side of the morph. The replaced cover below is hand-SVG to emphasise it is
 * user-made.
 */
const OriginalCover = () => (
  <img
    src="/images/cover-original.webp"
    alt=""
    className="morph__cover-img"
    loading="lazy"
    decoding="async"
  />
);

/**
 * Replaced album cover — diagonal stripes, hand-drawn Z, small "ZAPIC" stamp.
 */
const ReplacedCover = () => (
  <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <pattern id="stripes-morph" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <rect width="8" height="8" fill="#C6FF3D" />
        <rect width="4" height="8" fill="#A7E820" />
      </pattern>
    </defs>
    <rect width="80" height="80" fill="url(#stripes-morph)" />
    <path
      d="M 22 22 L 58 22 L 26 58 L 58 58"
      fill="none"
      stroke="#0A0A0B"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <g transform="translate(48 10) rotate(14)">
      <rect width="30" height="10" fill="#0A0A0B" opacity="0.85" />
      <text x="15" y="7.5" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="6" fontWeight="700" fill="#C6FF3D" letterSpacing="1">ZAPIC</text>
    </g>
  </svg>
);

export const TrackMorphDemo = () => {
  const reduced = useReducedMotion();

  return (
    <section id="morph-demo" className="container morph-section">
      <div className="morph">
        <div className="morph__copy">
          <h2 className="display">
            Вот как это<br />
            <em>выглядит.</em>
          </h2>
          <p>
            Обложка и название трека меняются — остальное в плеере остаётся
            как у Яндекса.
          </p>
        </div>

        <motion.div
          className="morph__card"
          initial={false}
          aria-hidden="true"
        >
          {!reduced ? (
            <motion.span
              className="morph__scanline"
              animate={scanlineAnim}
              transition={scanlineTransition}
            />
          ) : null}

          <div className="morph__cover">
            <motion.div
              className="morph__cover-layer morph__cover-layer--original"
              animate={reduced ? { opacity: 1 } : coverOriginalAnim}
              transition={reduced ? undefined : transitionLinear}
            >
              <OriginalCover />
            </motion.div>
            <motion.div
              className="morph__cover-layer morph__cover-layer--replaced"
              animate={reduced ? { opacity: 0 } : coverReplacedAnim}
              transition={reduced ? undefined : transitionLinear}
            >
              <ReplacedCover />
            </motion.div>
          </div>

          <div className="morph__rows">
            <motion.div
              className="morph__row"
              animate={reduced ? { opacity: 1 } : rowOriginalAnim}
              transition={reduced ? undefined : transitionLinear}
            >
              <strong>Popular Song</strong>
              <span>Mainstream Artist — Summer EP</span>
            </motion.div>
            <motion.div
              className="morph__row"
              animate={reduced ? { opacity: 0 } : rowReplacedAnim}
              transition={reduced ? undefined : transitionLinear}
            >
              <strong>Мой ремикс</strong>
              <span>ZapicOFF Edit — для слушателей</span>
            </motion.div>
          </div>

          <motion.div
            className="morph__badge"
            animate={reduced ? { opacity: 0 } : badgeAnim}
            transition={reduced ? undefined : transitionLinear}
          >
            <span className="badge badge--live">
              <span className="status-dot status-dot--live" />
              LIVE REPLACED
            </span>
          </motion.div>

          <div className="morph__wave">
            {waveBars.map((h, index) => (
              <motion.span
                key={index}
                className="morph__wave-bar"
                style={{ transform: `scaleY(${h})` }}
                animate={reduced ? undefined : {
                  transform: [
                    `scaleY(${h})`,
                    `scaleY(${Math.min(1, h + 0.15)})`,
                    `scaleY(${Math.max(0.15, h - 0.1)})`,
                    `scaleY(${h})`
                  ]
                }}
                transition={reduced ? undefined : {
                  duration: 1.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: index * 0.02
                }}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};
