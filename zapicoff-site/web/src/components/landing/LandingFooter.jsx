import React from 'react';
import { Link } from 'react-router-dom';

import { PATHS } from '../../routes';

const MARQUEE = [
  'ZAPIC-OFF',
  '★',
  'СДЕЛАНО В ГАРАЖЕ',
  '★',
  'MOD FOR Я.МУЗЫКА',
  '★',
  'v0.1',
  '★',
  'NO STREAMING OF OTHERS',
  '★'
];

export const LandingFooter = () => (
  <footer className="footer-mag" aria-labelledby="footer-heading">
    <h2 id="footer-heading" className="sr-only">Подвал сайта</h2>

    <div className="footer-mag__marquee marquee marquee--slow" aria-hidden="true">
      <div className="marquee__track">
        {[...MARQUEE, ...MARQUEE, ...MARQUEE].map((item, index) => (
          <span key={index} className="footer-mag__marquee-item">{item}</span>
        ))}
      </div>
    </div>

    <div className="container footer-mag__row">
      <Link to="/" className="footer-mag__brand" aria-label="ZapicOFF">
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
      </Link>

      <nav className="footer-mag__nav" aria-label="Ссылки подвала">
        <Link to={PATHS.login}>Войти</Link>
        <Link to={PATHS.register}>Регистрация</Link>
        <a href="#bento">Механика</a>
        <a href="#faq">Вопросы</a>
      </nav>
    </div>

    <div className="container footer-mag__bottom mono">
      <span>© 2026 · ZapicOFF · v0.1</span>
      <span>Мод для Я.Музыки 5.90 · Windows</span>
      <span className="footer-mag__dot">
        <span className="status-dot status-dot--live" />
        живой билд
      </span>
    </div>
  </footer>
);
