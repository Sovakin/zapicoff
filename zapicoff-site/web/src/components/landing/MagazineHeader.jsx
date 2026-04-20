import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

import { PATHS } from '../../routes';
import { MagneticButton } from '../primitives/MagneticButton';

/**
 * Sticky header that collapses to a compact glass bar after 24px of scroll.
 * No React state per animation frame — a single boolean flip via `scroll`
 * passive listener, React re-render only when the threshold is crossed.
 */
export const MagazineHeader = () => {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <motion.header
      className="magheader"
      data-compact={compact || undefined}
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
    >
      <div className="container magheader__row">
        <Link to="/" className="magheader__brand" aria-label="ZapicOFF — в начало">
          <svg width="22" height="22" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path
              d="M8 32h8v-12h8v24h8v-20h8v32h8v-16h8v4"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>ZapicOFF</span>
          <span className="magheader__stamp mono">β</span>
        </Link>

        <nav className="magheader__nav" aria-label="Главная навигация">
          <Link to={PATHS.login} className="magheader__link">
            Войти
          </Link>
          <MagneticButton
            as={Link}
            to={PATHS.register}
            className="btn btn--primary btn--sm"
            strength={0.4}
          >
            Попробовать
          </MagneticButton>
        </nav>
      </div>
    </motion.header>
  );
};
