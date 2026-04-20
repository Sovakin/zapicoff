import React, { useRef } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';

const items = [
  {
    q: 'Это бесплатно?',
    a: 'Да. Ни подписок, ни платежей. Свой сервер, свой диск, свои файлы.'
  },
  {
    q: 'Мой трек услышат другие?',
    a: 'Нет. Ты слышишь только свои подмены. Остальные слышат свои — или оригинал.'
  },
  {
    q: 'А Яндекс не забанит?',
    a: 'Подмена происходит локально, токены Яндекса мы не трогаем. Ни одного запроса от тебя к ним не уходит по-другому, чем обычно.'
  },
  {
    q: 'Как всё отменить?',
    a: 'В кабинете — тумблер «выключить» и кнопка «удалить». Яндекс Музыка возвращается к тому, какой была.'
  }
];

const FaqItem = ({ item, index }) => {
  const ref = useRef(null);
  const mx = useMotionValue(-200);
  const my = useMotionValue(-200);
  const spotlight = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(240px circle at ${x}px ${y}px, rgba(198,255,61,0.12), transparent 70%)`
  );

  const onMove = (event) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set(event.clientX - rect.left);
    my.set(event.clientY - rect.top);
  };
  const onLeave = () => {
    mx.set(-200);
    my.set(-200);
  };

  return (
    <motion.li
      ref={ref}
      className="faq__item"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28, delay: index * 0.06 }}
    >
      <motion.span className="faq__spotlight" style={{ background: spotlight }} aria-hidden="true" />
      <span className="faq__num mono">0{index + 1}</span>
      <details>
        <summary>{item.q}</summary>
        <p>{item.a}</p>
      </details>
    </motion.li>
  );
};

export const FAQ = () => (
  <section className="container faq" aria-labelledby="faq-heading">
    <header className="faq__head">
      <span className="faq__kicker mono">ВОПРОСЫ</span>
      <h2 id="faq-heading" className="display">
        То, о чём спрашивают<em>.</em>
      </h2>
    </header>

    <ol className="faq__list">
      {items.map((item, index) => (
        <FaqItem key={item.q} item={item} index={index} />
      ))}
    </ol>
  </section>
);
