import React from 'react';
import { Link } from 'react-router-dom';

import { MagazineHeader } from '../components/landing/MagazineHeader';
import { LandingFooter } from '../components/landing/LandingFooter';
import { GrainOverlay } from '../components/landing/GrainOverlay';
import { PATHS } from '../routes';

export const NotFoundPage = () => (
  <>
    <MagazineHeader />
    <section className="container notfound">
      <span className="notfound__code">404 · страница пропала</span>
      <h1 className="notfound__title">
        Трек не найден<em>.</em>
      </h1>
      <p className="notfound__lede">
        Ссылка устарела или кабинет ещё не заведён. Возвращайся на главную — оттуда всё на месте.
      </p>
      <div className="notfound__actions">
        <Link to={PATHS.landing} className="btn btn--primary btn--lg">
          На главную
        </Link>
        <Link to={PATHS.login} className="btn btn--secondary btn--lg">
          Войти в кабинет
        </Link>
      </div>
      <div className="notfound__signature">ZAP / 404 / EOF</div>
    </section>
    <LandingFooter />
    <GrainOverlay />
  </>
);
