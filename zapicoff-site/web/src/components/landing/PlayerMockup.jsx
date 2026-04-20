import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { SPRING } from '../../config/motion-config';

/**
 * Hero illustration: a hand-drawn-feeling stylised Yandex-Music-like window
 * with a cassette reel physically swapping the cover. Pure inline SVG —
 * no raster assets, no npm illustration packs. Designed to feel printed,
 * not "AI-generated": off-axis rotation, a stamp, scribbled annotations,
 * a halftone pattern, a cassette that has been physically patched over
 * the window.
 *
 * Intentional imperfections:
 *  - the window is rotated ~-4deg
 *  - the cassette is rotated ~8deg with a visible "shadow"
 *  - annotation arrows are rough, not splined
 *  - the stamp is slightly misaligned with the window corner
 */
export const PlayerMockup = () => {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className="player-mockup"
      initial={{ opacity: 0, y: 18, rotate: -6 }}
      animate={{ opacity: 1, y: 0, rotate: -3.5 }}
      transition={{ ...SPRING, delay: 0.15 }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 560 520"
        xmlns="http://www.w3.org/2000/svg"
        className="player-mockup__svg"
      >
        <defs>
          {/* Halftone dot pattern for the original cover */}
          <pattern id="halftone" width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#3a1e5a" />
            <circle cx="1.5" cy="1.5" r="1.2" fill="#6c2f87" />
          </pattern>
          {/* Diagonal stripe pattern for the replaced cover */}
          <pattern id="stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="10" height="10" fill="#C6FF3D" />
            <rect width="5" height="10" fill="#A7E820" />
          </pattern>
          {/* Stamp ink texture (noise clipped to a shape) */}
          <filter id="roughen" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="1.6" />
          </filter>
          <filter id="soft-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {/* Soft brand glow behind the window */}
        <ellipse cx="300" cy="260" rx="230" ry="120" fill="#C6FF3D" opacity="0.22" filter="url(#soft-glow)" />

        {/* The window — slightly off-axis, hand-placed */}
        <g transform="translate(70 70) rotate(-3.5 220 190)">
          {/* Drop shadow */}
          <rect x="10" y="14" width="420" height="360" rx="18" fill="#000" opacity="0.5" />

          {/* Window body */}
          <rect x="0" y="0" width="420" height="360" rx="18" fill="#17171C" stroke="#2F2F36" strokeWidth="1.5" />

          {/* Traffic-light controls */}
          <circle cx="22" cy="22" r="6" fill="#FF5F56" />
          <circle cx="42" cy="22" r="6" fill="#FFBD2E" />
          <circle cx="62" cy="22" r="6" fill="#27C93F" />
          <text x="210" y="26" fontSize="10" fill="#5A5A63" fontFamily="'IBM Plex Mono', monospace" textAnchor="middle">music.yandex.ru</text>

          {/* Top divider */}
          <line x1="0" y1="46" x2="420" y2="46" stroke="#242429" strokeWidth="1" />

          {/* Sidebar nav */}
          <g fill="#3a3a42" fontFamily="'IBM Plex Mono', monospace" fontSize="9">
            <rect x="16" y="64" width="8" height="8" rx="2" fill="#5a5a63" />
            <text x="30" y="71">ГЛАВНАЯ</text>
            <rect x="16" y="84" width="8" height="8" rx="2" />
            <text x="30" y="91">МОЯ ВОЛНА</text>
            <rect x="16" y="104" width="8" height="8" rx="2" />
            <text x="30" y="111">КОЛЛЕКЦИЯ</text>
            <rect x="16" y="124" width="8" height="8" rx="2" />
            <text x="30" y="131">ПЛЕЙЛИСТЫ</text>
          </g>

          {/* Cover — original */}
          <g transform="translate(120 70)">
            <rect width="140" height="140" rx="8" fill="url(#halftone)" />
            <text x="70" y="82" fontFamily="'Fraunces', serif" fontSize="56" fontWeight="700" fill="#F5F5F7" textAnchor="middle" opacity="0.85">О</text>
          </g>

          {/* Track meta */}
          <g transform="translate(278 80)" fontFamily="'Space Grotesk', sans-serif">
            <text x="0" y="0" fontSize="14" fontWeight="600" fill="#F5F5F7">Popular Song</text>
            <text x="0" y="20" fontSize="11" fill="#8A8A93">Mainstream Artist</text>
            <text x="0" y="36" fontSize="9" fill="#5a5a63" fontFamily="'IBM Plex Mono', monospace">SUMMER EP — 03:42</text>

            {/* Progress bar */}
            <rect x="0" y="56" width="110" height="4" rx="2" fill="#242429" />
            <rect x="0" y="56" width="52" height="4" rx="2" fill="#C6FF3D" />
            <text x="0" y="76" fontSize="8" fill="#5a5a63" fontFamily="'IBM Plex Mono', monospace">01:54</text>
            <text x="110" y="76" fontSize="8" fill="#5a5a63" fontFamily="'IBM Plex Mono', monospace" textAnchor="end">03:42</text>

            {/* Controls */}
            <g transform="translate(0 96)" fill="#8A8A93">
              <path d="M 0 6 L 10 0 L 10 12 Z" />
              <circle cx="30" cy="6" r="9" fill="#C6FF3D" />
              <path d="M 26 2 L 26 10 L 34 6 Z" fill="#0A0A0B" />
              <path d="M 55 0 L 55 12 L 65 6 Z" />
            </g>
          </g>

          {/* Wave row across bottom */}
          <g transform="translate(16 240)">
            {Array.from({ length: 46 }).map((_, i) => {
              const h = 4 + Math.abs(Math.sin(i * 0.42) * 22 + Math.cos(i * 1.1) * 8);
              return (
                <rect
                  key={i}
                  x={i * 8.4}
                  y={28 - h / 2}
                  width="3.6"
                  height={h}
                  rx="1.8"
                  fill={i < 22 ? '#C6FF3D' : '#242429'}
                />
              );
            })}
          </g>

          {/* Footer status bar */}
          <line x1="0" y1="306" x2="420" y2="306" stroke="#242429" strokeWidth="1" />
          <g fontFamily="'IBM Plex Mono', monospace" fontSize="8" fill="#5a5a63">
            <text x="16" y="326">STREAM · HI-FI · 320kbps</text>
            <circle cx="400" cy="323" r="3" fill="#3DFFB0" />
            <text x="392" y="326" textAnchor="end">ONLINE</text>
          </g>

          {/* "REPLACED" stamp, slightly misaligned */}
          <g transform="translate(264 32) rotate(-14)" filter="url(#roughen)">
            <rect x="-2" y="-2" width="128" height="38" fill="none" stroke="#FF2E63" strokeWidth="2.5" />
            <rect x="-6" y="-6" width="136" height="46" fill="none" stroke="#FF2E63" strokeWidth="1" opacity="0.55" />
            <text
              x="62"
              y="23"
              fontFamily="'IBM Plex Mono', monospace"
              fontSize="16"
              fontWeight="700"
              letterSpacing="2"
              fill="#FF2E63"
              textAnchor="middle"
            >
              REPLACED
            </text>
          </g>
        </g>

        {/* Cassette reel taped onto the window — physical "patch" */}
        <g transform="translate(310 280) rotate(8)">
          {/* Cassette shadow */}
          <rect x="6" y="8" width="220" height="140" rx="10" fill="#000" opacity="0.6" />
          {/* Cassette body */}
          <rect x="0" y="0" width="220" height="140" rx="10" fill="#0E0E12" stroke="#C6FF3D" strokeWidth="2" />
          {/* Top label */}
          <rect x="10" y="10" width="200" height="52" rx="4" fill="#F5F5F7" />
          <text x="110" y="32" textAnchor="middle" fontFamily="'Fraunces', serif" fontSize="18" fontWeight="700" fill="#0A0A0B">ZAPIC-OFF</text>
          <text x="110" y="50" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="9" fill="#5a5a63" letterSpacing="2">SIDE A · v0.1 · DIY</text>
          {/* Handwritten track on label */}
          <text x="18" y="58" fontFamily="'Fraunces', serif" fontStyle="italic" fontSize="10" fill="#FF2E63">— твой ремикс</text>
          {/* Window + reels */}
          <rect x="22" y="74" width="176" height="48" rx="4" fill="#05050A" stroke="#2f2f36" strokeWidth="1" />
          {/* Reel holes */}
          <g stroke="#C6FF3D" strokeWidth="1.3" fill="none">
            <circle cx="60" cy="98" r="16" />
            <circle cx="60" cy="98" r="5" />
            <circle cx="160" cy="98" r="16" />
            <circle cx="160" cy="98" r="5" />
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <g key={n}>
                <line x1={60 + Math.cos((n * Math.PI) / 3) * 8} y1={98 + Math.sin((n * Math.PI) / 3) * 8} x2={60 + Math.cos((n * Math.PI) / 3) * 14} y2={98 + Math.sin((n * Math.PI) / 3) * 14} />
                <line x1={160 + Math.cos((n * Math.PI) / 3) * 8} y1={98 + Math.sin((n * Math.PI) / 3) * 8} x2={160 + Math.cos((n * Math.PI) / 3) * 14} y2={98 + Math.sin((n * Math.PI) / 3) * 14} />
              </g>
            ))}
          </g>
          {/* Tape between reels */}
          <line x1="76" y1="98" x2="144" y2="98" stroke="#C6FF3D" strokeWidth="2.5" />
          {/* Corner screws */}
          {[[10, 10], [210, 10], [10, 130], [210, 130]].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="2" fill="#5a5a63" />
              <line x1={x - 1.5} y1={y - 1.5} x2={x + 1.5} y2={y + 1.5} stroke="#0A0A0B" strokeWidth="0.7" />
            </g>
          ))}

          {/* Spinning reels */}
          {!reduced && (
            <>
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'linear' }}
                style={{ transformOrigin: '60px 98px' }}
              >
                <line x1="60" y1="84" x2="60" y2="112" stroke="#C6FF3D" strokeWidth="1.4" />
                <line x1="46" y1="98" x2="74" y2="98" stroke="#C6FF3D" strokeWidth="1.4" />
              </motion.g>
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'linear' }}
                style={{ transformOrigin: '160px 98px' }}
              >
                <line x1="160" y1="84" x2="160" y2="112" stroke="#C6FF3D" strokeWidth="1.4" />
                <line x1="146" y1="98" x2="174" y2="98" stroke="#C6FF3D" strokeWidth="1.4" />
              </motion.g>
            </>
          )}
        </g>

        {/* Piece of tape holding the cassette on, rotated haphazardly */}
        <g transform="translate(290 270) rotate(-28)" opacity="0.78">
          <rect x="0" y="0" width="90" height="22" fill="#F5F5F7" opacity="0.16" />
          <rect x="0" y="0" width="90" height="22" fill="none" stroke="#F5F5F7" strokeDasharray="2 3" opacity="0.35" strokeWidth="0.6" />
        </g>
        <g transform="translate(460 380) rotate(22)" opacity="0.78">
          <rect x="0" y="0" width="64" height="20" fill="#F5F5F7" opacity="0.14" />
          <rect x="0" y="0" width="64" height="20" fill="none" stroke="#F5F5F7" strokeDasharray="2 3" opacity="0.35" strokeWidth="0.6" />
        </g>

        {/* Sticker sparkles for character */}
        <g fill="#C6FF3D">
          <circle cx="44" cy="200" r="3" />
          <circle cx="520" cy="96" r="2.5" />
          <circle cx="494" cy="460" r="3.5" />
        </g>
      </svg>
    </motion.div>
  );
};
