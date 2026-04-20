import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform
} from 'motion/react';

import { PATHS } from '../../routes';
import { SPRING } from '../../config/motion-config';
import { MagneticButton } from '../primitives/MagneticButton';
import { PlayerMockup } from './PlayerMockup';

const MARQUEE_ITEMS = [
  'MP3 · FLAC · OGG',
  'REPLACE',
  'LOCAL-FIRST',
  'NO STREAMING OF OTHERS',
  'WINDOWS · Я.МУЗЫКА 5.90',
  'DIY',
  'ZAPIC-OFF',
  'v0.1'
];

export const Hero = () => {
  const reduced = useReducedMotion();
  const figureRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: figureRef,
    offset: ['start end', 'end start']
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ['0%', reduced ? '0%' : '-14%']);
  const parallaxRot = useTransform(scrollYProgress, [0, 1], [-3.5, reduced ? -3.5 : 1.5]);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__grid">
        <div className="hero__copy">
          <motion.span
            className="hero__eyebrow mono"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={SPRING}
          >
            <span className="status-dot status-dot--live" aria-hidden="true" />
            Живой мод · v0.1 · Windows
          </motion.span>

          <motion.h1
            id="hero-title"
            className="hero__title display"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
          >
            Свой трек.<br />
            <em>В Яндекс Музыке.</em>
          </motion.h1>

          <motion.p
            className="hero__lede"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.06 }}
          >
            Загружаешь свой mp3&nbsp;— плеер Яндекс Музыки играет его вместо
            оригинала. Остальное выглядит как обычно.
          </motion.p>

          <motion.div
            className="hero__actions"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.12 }}
          >
            <MagneticButton
              as={Link}
              to={PATHS.register}
              className="btn btn--primary btn--lg"
              strength={0.35}
            >
              Попробовать
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h9M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </MagneticButton>
            <a href="#steps" className="btn btn--secondary btn--lg hero__downlink">
              <span>Как это работает</span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M7 2v9M3 7l4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </motion.div>

          <motion.dl
            className="hero__facts"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ ...SPRING, delay: 0.22 }}
          >
            <div className="hero__fact">
              <dt className="mono">устанавливается</dt>
              <dd>1 командой</dd>
            </div>
            <div className="hero__fact">
              <dt className="mono">слышат</dt>
              <dd>только ты</dd>
            </div>
            <div className="hero__fact">
              <dt className="mono">откат</dt>
              <dd>один клик</dd>
            </div>
          </motion.dl>
        </div>

        <motion.div
          ref={figureRef}
          className="hero__figure"
          style={{ y: parallaxY, rotate: parallaxRot }}
        >
          <PlayerMockup />
        </motion.div>
      </div>

      <div className="hero__marquee marquee" aria-hidden="true">
        <div className="marquee__track" style={{ '--dur-ambient': '42s' }}>
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, index) => (
            <span key={index} className="hero__marquee-item">
              <span className="hero__marquee-dot" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};
