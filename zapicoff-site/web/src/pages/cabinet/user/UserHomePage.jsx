import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useSettings } from '../../../providers/SettingsProvider';
import { useToast } from '../../../providers/ToastProvider';
import { formatDateTime } from '../../../lib/format';
import { PATHS } from '../../../routes';
import { Button } from '../../../components/primitives/Button';
import { StatusDot } from '../../../components/primitives/StatusDot';
import { Badge } from '../../../components/primitives/Badge';

const statusBadge = (status) => {
  if (status === 'pending') return <Badge variant="warning">На рассмотрении</Badge>;
  if (status === 'approved') return <Badge variant="success">Одобрено</Badge>;
  if (status === 'rejected') return <Badge variant="danger">Отклонено</Badge>;
  return null;
};

export const UserHomePage = () => {
  const { currentUser, token } = useSession();
  const { enabled, busy, toggle } = useSettings();
  const toast = useToast();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.getMyApplication(token)
      .then((data) => { if (!cancelled) setApplication(data.item || null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Кабинет слушателя</span>
          <h1>Привет, {currentUser.displayName}!</h1>
          <p>
            Твоя роль — слушатель. Здесь ты управляешь глобальным тумблером мода и при желании можешь подать заявку
            на статус артиста, чтобы загружать свои треки для подмены.
          </p>
        </div>
      </div>

      <div className="stack gap-4">
        <section className="card card--elevated">
          <div className="card__head">
            <div>
              <span className="eyebrow">Глобальный мод</span>
              <h2 className="card__title">Тумблер подмены треков</h2>
            </div>
            <div className="status-pill" data-active={enabled ? 'true' : 'false'}>
              <StatusDot live={enabled} />
              <span>{enabled ? 'Мод активен' : 'Мод выключен'}</span>
            </div>
          </div>
          <p className="muted" style={{ maxWidth: '56ch' }}>
            Когда мод включён, клиент Яндекс Музыки в твоей системе подменяет треки, для которых у артистов есть
            правила. Выключение мгновенно остановит подмену.
          </p>
          <div className="row gap-2" style={{ marginTop: '1.2rem' }}>
            <Button variant="primary" disabled={busy} onClick={() => toggle(!enabled)}>
              {enabled ? 'Выключить мод' : 'Включить мод'}
            </Button>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <div>
              <span className="eyebrow">Заявка на артиста</span>
              <h2 className="card__title">
                {loading ? 'Загрузка…' : application ? 'Твоя заявка' : 'Хочешь загружать свои треки?'}
              </h2>
            </div>
            {application ? statusBadge(application.status) : null}
          </div>

          {loading ? null : application ? (
            <div className="stack gap-2">
              <p className="muted">
                <strong style={{ color: 'var(--text)' }}>{application.artistName}</strong> · подана{' '}
                {formatDateTime(application.createdAt)}
              </p>
              {application.bio ? <p className="muted">{application.bio}</p> : null}
              {application.status === 'approved' ? (
                <p className="muted">
                  Твоя заявка одобрена. После повторного захода ты попадёшь сразу в кабинет артиста.
                </p>
              ) : application.status === 'rejected' ? (
                <div>
                  <p className="muted">
                    Заявка отклонена{application.decisionNote ? `: ${application.decisionNote}` : ''}.
                  </p>
                  <div style={{ marginTop: '0.8rem' }}>
                    <Link to={PATHS.user.apply} className="btn btn--secondary">Подать заново</Link>
                  </div>
                </div>
              ) : (
                <p className="muted">Мы уведомим тебя, как только админ примет решение.</p>
              )}
            </div>
          ) : (
            <div className="stack gap-3">
              <p className="muted">
                Заполни короткую анкету: имя артиста, пара строк о себе, ссылка на портфолио. Админ одобрит — и в
                следующий раз ты попадёшь в кабинет артиста.
              </p>
              <div>
                <Link to={PATHS.user.apply} className="btn btn--primary">Подать заявку</Link>
              </div>
            </div>
          )}
        </section>

        <section className="card card--outlined">
          <span className="eyebrow">Профиль</span>
          <dl className="fact-grid">
            <div className="fact">
              <dt className="fact__label">Имя</dt>
              <dd className="fact__value">{currentUser.displayName}</dd>
            </div>
            <div className="fact">
              <dt className="fact__label">Email</dt>
              <dd className="fact__value mono">{currentUser.email}</dd>
            </div>
            <div className="fact">
              <dt className="fact__label">Регистрация</dt>
              <dd className="fact__value">{formatDateTime(currentUser.createdAt)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
};
