import React, { memo, useEffect, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useReducedMotion
} from 'motion/react';

import { SPRING } from '../../config/motion-config';

/* ------------------------------------------------------------------ */
/* Card 1 — Intelligent List (auto-sorting queue, layoutId swaps)     */
/* ------------------------------------------------------------------ */
const QUEUE_SEED = [
  { id: 'q1', title: 'Popular Song',  sub: 'Mainstream Artist',       tag: 'оригинал' },
  { id: 'q2', title: 'Мой ремикс',     sub: 'ZapicOFF Edit',          tag: 'твой' },
  { id: 'q3', title: 'Summer EP 03',  sub: 'Mainstream Artist',       tag: 'оригинал' },
  { id: 'q4', title: 'Garage Demo',   sub: 'ZapicOFF · из подвала',   tag: 'твой' }
];

const QueueCard = memo(function QueueCard({ reduced }) {
  const [items, setItems] = useState(QUEUE_SEED);

  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => {
      setItems((prev) => {
        const next = prev.slice();
        const [picked] = next.splice(Math.floor(Math.random() * next.length), 1);
        next.unshift(picked);
        return next;
      });
    }, 2400);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <div className="bento__queue" aria-hidden="true">
      <motion.ul className="bento__queue-list" layout>
        {items.map((item, index) => (
          <motion.li
            key={item.id}
            layout
            layoutId={item.id}
            transition={SPRING}
            className="bento__queue-row"
            data-tag={item.tag}
            data-lead={index === 0 ? 'true' : undefined}
          >
            <span className="bento__queue-pos mono">{String(index + 1).padStart(2, '0')}</span>
            <div className="bento__queue-body">
              <strong>{item.title}</strong>
              <span>{item.sub}</span>
            </div>
            <span className="bento__queue-tag mono">{item.tag}</span>
          </motion.li>
        ))}
      </motion.ul>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Card 2 — Command Input (typewriter cycling through prompts)        */
/* ------------------------------------------------------------------ */
const PROMPTS = [
  'заменить: Popular Song → мой ремикс',
  'найти трек по id 12345678',
  'правило активно только для меня',
  'откатить: удалить все замены'
];

const TypewriterCard = memo(function TypewriterCard({ reduced }) {
  const [text, setText] = useState(PROMPTS[0]);

  useEffect(() => {
    if (reduced) { setText(PROMPTS[0]); return undefined; }

    let cancelled = false;
    let index = 0;

    const loop = async () => {
      while (!cancelled) {
        const target = PROMPTS[index % PROMPTS.length];
        for (let i = 0; i <= target.length; i += 1) {
          if (cancelled) return;
          setText(target.slice(0, i));
          await new Promise((r) => setTimeout(r, 32));
        }
        await new Promise((r) => setTimeout(r, 1400));
        for (let i = target.length; i >= 0; i -= 1) {
          if (cancelled) return;
          setText(target.slice(0, i));
          await new Promise((r) => setTimeout(r, 18));
        }
        index += 1;
      }
    };
    loop();
    return () => { cancelled = true; };
  }, [reduced]);

  return (
    <div className="bento__cmd" aria-hidden="true">
      <div className="bento__cmd-bar">
        <span className="bento__cmd-prompt mono">zapicoff&nbsp;›</span>
        <span className="bento__cmd-text mono">{text}</span>
        <span className="bento__cmd-caret" />
      </div>
      <div className="bento__cmd-hint mono">ENTER</div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Card 3 — Live Status (breathing dot + overshoot badge)             */
/* ------------------------------------------------------------------ */
const STATUS_ROWS = [
  { id: 's1', label: 'мод', value: 'активен', state: 'live' },
  { id: 's2', label: 'правил', value: '12', state: 'mono' },
  { id: 's3', label: 'замен сегодня', value: '47', state: 'mono' }
];

const LiveStatusCard = memo(function LiveStatusCard({ reduced }) {
  const [showBadge, setShowBadge] = useState(false);

  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => {
      setShowBadge((v) => !v);
    }, 3200);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <div className="bento__status" aria-hidden="true">
      <div className="bento__status-head">
        <span className="status-dot status-dot--live" />
        <span className="bento__status-label">работает прямо сейчас</span>
      </div>

      <dl className="bento__status-grid">
        {STATUS_ROWS.map((row) => (
          <div key={row.id} className="bento__status-row" data-state={row.state}>
            <dt className="mono">{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      <AnimatePresence>
        {showBadge && (
          <motion.span
            className="bento__status-flash"
            initial={{ scale: 0.6, opacity: 0, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          >
            +1 замена
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Card 4 — Wide Data Stream (infinite marquee of track tiles)        */
/* ------------------------------------------------------------------ */
const STREAM_ITEMS = [
  { id: 't1', title: 'Night Drive', sub: 'edit · 02:18' },
  { id: 't2', title: 'Basement Take', sub: 'demo · 03:44' },
  { id: 't3', title: 'Summer Cut', sub: 'remix · 04:02' },
  { id: 't4', title: 'Void Loop', sub: 'private · 05:31' },
  { id: 't5', title: 'Tape B-side', sub: 'cassette · 02:55' },
  { id: 't6', title: 'ZAPIC v0', sub: 'ritual · 01:09' }
];

const StreamCard = memo(function StreamCard() {
  const doubled = [...STREAM_ITEMS, ...STREAM_ITEMS];
  return (
    <div className="bento__stream" aria-hidden="true">
      <div className="bento__stream-head">
        <span className="mono">сегодня в ротации</span>
        <span className="bento__stream-count mono">
          {STREAM_ITEMS.length}<span>/дн</span>
        </span>
      </div>
      <div className="marquee bento__stream-marquee">
        <div className="marquee__track" style={{ '--dur-ambient': '28s' }}>
          {doubled.map((item, index) => (
            <div key={`${item.id}-${index}`} className="bento__stream-card">
              <div className="bento__stream-cover" aria-hidden="true">
                <span style={{ transform: `rotate(${(index * 37) % 360}deg)` }} />
              </div>
              <div className="bento__stream-meta">
                <strong>{item.title}</strong>
                <span className="mono">{item.sub}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Card 5 — Contextual UI (focus mode, highlight + floating toolbar)   */
/* ------------------------------------------------------------------ */
const FocusCard = memo(function FocusCard({ reduced }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => setActive((v) => !v), 2800);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <div className="bento__focus" aria-hidden="true">
      <div className="bento__focus-code">
        <div className="bento__focus-line"><span className="mono">01</span><span>trackId: <em>12345678</em></span></div>
        <motion.div
          className="bento__focus-line bento__focus-line--active"
          animate={active ? { backgroundColor: 'rgba(198, 255, 61, 0.14)' } : { backgroundColor: 'rgba(198, 255, 61, 0)' }}
          transition={{ duration: 0.6 }}
        >
          <span className="mono">02</span>
          <span>replace → <strong>my-remix.mp3</strong></span>
        </motion.div>
        <div className="bento__focus-line"><span className="mono">03</span><span>scope: только для меня</span></div>
        <div className="bento__focus-line"><span className="mono">04</span><span>quality: raw · 44.1 kHz</span></div>
      </div>

      <AnimatePresence>
        {active && (
          <motion.div
            className="bento__focus-toolbar glass"
            initial={{ y: 10, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <button type="button" className="bento__focus-tool" aria-label="Сохранить">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7l3 3 5-6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="bento__focus-tool" aria-label="Переименовать">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 10l7-7 3 3-7 7H2v-3z" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="bento__focus-tool" aria-label="Удалить">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 4h8M5 4V3h4v1M5 4v7h4V4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Section composition                                                */
/* ------------------------------------------------------------------ */
export const BentoShowcase = () => {
  const reduced = useReducedMotion();

  return (
    <section id="bento" className="container bento" aria-labelledby="bento-heading">
      <header className="bento__head">
        <span className="bento__kicker mono">ЖИВАЯ МЕХАНИКА</span>
        <h2 id="bento-heading" className="bento__title display">
          Не просто плейлист<em>.</em>{' '}
          <span className="bento__title-alt">Это рабочий стол твоей музыки.</span>
        </h2>
      </header>

      <div className="bento__grid">
        <article className="bento__card bento__card--wide bento__card--queue" aria-label="Очередь замен">
          <div className="bento__card-frame">
            <QueueCard reduced={reduced} />
          </div>
        </article>
        <p className="bento__label">
          <span className="mono">01 / очередь</span>
          <strong>Правила пересортируются сами</strong>
          <span>Недавние — выше. Не приходится двигать руками.</span>
        </p>

        <article className="bento__card bento__card--cmd" aria-label="Командная строка">
          <div className="bento__card-frame">
            <TypewriterCard reduced={reduced} />
          </div>
        </article>
        <p className="bento__label">
          <span className="mono">02 / команды</span>
          <strong>Всё управляется одной строкой</strong>
          <span>Поиск, замена, откат — без лабиринтов меню.</span>
        </p>

        <article className="bento__card bento__card--status" aria-label="Статус мода">
          <div className="bento__card-frame">
            <LiveStatusCard reduced={reduced} />
          </div>
        </article>
        <p className="bento__label">
          <span className="mono">03 / состояние</span>
          <strong>Видно, что мод работает</strong>
          <span>Индикатор в плеере. Счётчик замен. Ничего скрытого.</span>
        </p>

        <article className="bento__card bento__card--wide bento__card--stream" aria-label="Поток треков">
          <div className="bento__card-frame">
            <StreamCard />
          </div>
        </article>
        <p className="bento__label">
          <span className="mono">04 / ротация</span>
          <strong>Твоя библиотека играет сама</strong>
          <span>Каждый трек — локальный файл, а не стрим.</span>
        </p>

        <article className="bento__card bento__card--focus" aria-label="Контекст замены">
          <div className="bento__card-frame">
            <FocusCard reduced={reduced} />
          </div>
        </article>
        <p className="bento__label">
          <span className="mono">05 / правило</span>
          <strong>Под каждой подменой — живой контекст</strong>
          <span>Видно, какой файл, какой трек, с каким качеством.</span>
        </p>
      </div>
    </section>
  );
};
