import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform
} from 'motion/react';

import { STAGGER_PARENT, STAGGER_CHILD } from '../../config/motion-config';

const StepUpload = () => (
  <svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" className="step__art" aria-hidden="true">
    <rect x="30" y="72" width="140" height="70" rx="8" fill="#0E0E12" stroke="#C6FF3D" strokeWidth="2" strokeDasharray="6 4" />
    <text x="100" y="118" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="10" fill="#8A8A93" letterSpacing="2">MP3</text>
    <g transform="translate(74 14)">
      <rect x="0" y="0" width="52" height="60" rx="4" fill="#F5F5F7" />
      <path d="M 40 0 L 40 12 L 52 12 Z" fill="#C6FF3D" />
      <text x="26" y="36" textAnchor="middle" fontFamily="'Space Grotesk', sans-serif" fontSize="9" fill="#0A0A0B" fontWeight="600">файл</text>
      <text x="26" y="50" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="7" fill="#8A8A93">.mp3</text>
      <g transform="translate(6 50)">
        <circle cx="4" cy="4" r="3" fill="#FF2E63" />
        <line x1="7" y1="4" x2="7" y2="-4" stroke="#FF2E63" strokeWidth="1.4" />
      </g>
    </g>
    <g stroke="#C6FF3D" strokeWidth="2" fill="none">
      <line x1="100" y1="66" x2="100" y2="78" strokeLinecap="round" />
      <path d="M 94 74 L 100 80 L 106 74" strokeLinejoin="round" />
    </g>
  </svg>
);

const StepToggle = () => (
  <svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" className="step__art" aria-hidden="true">
    <rect x="44" y="62" width="112" height="44" rx="22" fill="#0E0E12" stroke="#C6FF3D" strokeWidth="2" />
    <circle cx="132" cy="84" r="22" fill="#C6FF3D" opacity="0.25" />
    <circle cx="132" cy="84" r="16" fill="#C6FF3D" />
    <text x="132" y="88" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="10" fill="#0A0A0B" fontWeight="700">ON</text>
    <text x="64" y="89" fontFamily="'IBM Plex Mono', monospace" fontSize="9" fill="#5a5a63" letterSpacing="2">OFF</text>
    <g stroke="#FF2E63" strokeWidth="1.6" strokeLinecap="round">
      <line x1="160" y1="56" x2="166" y2="50" />
      <line x1="170" y1="64" x2="178" y2="62" />
      <line x1="170" y1="102" x2="178" y2="104" />
      <line x1="160" y1="110" x2="166" y2="116" />
    </g>
    <text x="100" y="138" textAnchor="middle" fontFamily="'Fraunces', serif" fontStyle="italic" fontSize="11" fill="#8A8A93">тумблер в плеере</text>
  </svg>
);

const StepPlay = () => (
  <svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" className="step__art" aria-hidden="true">
    <circle cx="74" cy="84" r="38" fill="#C6FF3D" />
    <path d="M 64 68 L 64 100 L 92 84 Z" fill="#0A0A0B" />
    <g stroke="#C6FF3D" strokeWidth="2.4" strokeLinecap="round" fill="none">
      <path d="M 122 68 Q 134 84, 122 100" />
      <path d="M 138 58 Q 156 84, 138 110" opacity="0.7" />
      <path d="M 154 48 Q 178 84, 154 120" opacity="0.45" />
    </g>
    <g transform="translate(30 132) rotate(-6)">
      <rect x="-4" y="-4" width="110" height="24" fill="none" stroke="#FF2E63" strokeWidth="1.4" />
      <text x="51" y="12" textAnchor="middle" fontFamily="'Fraunces', serif" fontStyle="italic" fontSize="12" fill="#FF2E63">играет твой файл</text>
    </g>
  </svg>
);

const STEPS = [
  {
    n: '01',
    art: <StepUpload />,
    title: 'Загрузи mp3',
    body: 'В кабинете выбираешь файл и пишешь, какую песню заменить.',
    tint: 'brand',
    offset: '0rem'
  },
  {
    n: '02',
    art: <StepToggle />,
    title: 'Включи мод',
    body: 'В Яндекс Музыке появляется тумблер. Щёлкнул — работает.',
    tint: 'accent',
    offset: '2.2rem'
  },
  {
    n: '03',
    art: <StepPlay />,
    title: 'Слушай',
    body: 'Нажимаешь Play — в колонках твой файл. Яндекс не в курсе.',
    tint: 'brand',
    offset: '0.6rem'
  }
];

/** SVG path drawn across the 3 cards, stroke length tied to scroll progress. */
const Connector = ({ reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 80%', 'end 40%']
  });
  const drawn = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <svg
      ref={ref}
      className="steps-new__connector"
      viewBox="0 0 1200 360"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="steps-connector-grad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#C6FF3D" />
          <stop offset="55%" stopColor="#FF2E63" />
          <stop offset="100%" stopColor="#C6FF3D" />
        </linearGradient>
      </defs>
      <motion.path
        d="M 80 120 C 280 40, 420 260, 600 180 S 960 60, 1120 220"
        stroke="url(#steps-connector-grad)"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        pathLength={1}
        style={reduced ? { pathLength: 1 } : { pathLength: drawn }}
      />
      <motion.path
        d="M 80 120 C 280 40, 420 260, 600 180 S 960 60, 1120 220"
        stroke="rgba(198, 255, 61, 0.18)"
        strokeWidth="1"
        strokeDasharray="3 5"
        fill="none"
      />
    </svg>
  );
};

export const Steps = () => {
  const reduced = useReducedMotion();

  return (
    <section id="steps" className="container steps-new" aria-labelledby="steps-heading">
      <header className="steps-new__head">
        <span className="steps-new__kicker mono">КАК ДЕЛАТЬ</span>
        <h2 id="steps-heading" className="steps-new__title display">
          Три шага<em>.</em>
          <br />
          <span className="steps-new__title-alt">Больше ничего не&nbsp;нужно.</span>
        </h2>
      </header>

      <div className="steps-new__stage">
        <Connector reduced={reduced} />

        <motion.ol
          className="steps-new__list"
          variants={STAGGER_PARENT}
          initial="initial"
          whileInView="animate"
          viewport={{ once: true, amount: 0.2 }}
        >
          {STEPS.map((step, index) => (
            <motion.li
              key={step.n}
              variants={STAGGER_CHILD}
              className="step"
              data-tint={step.tint}
              data-col={index + 1}
              style={{ '--step-offset': step.offset }}
            >
              <div className="step__illo">
                <span className="step__illo-grid" aria-hidden="true" />
                {step.art}
              </div>
              <div className="step__meta">
                <span className="step__num display">{step.n}</span>
                <h3 className="step__title">{step.title}</h3>
                <p className="step__body">{step.body}</p>
              </div>
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </section>
  );
};
