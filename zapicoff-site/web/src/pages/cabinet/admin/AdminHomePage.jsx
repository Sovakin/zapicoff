import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { PATHS } from '../../../routes';
import { Badge } from '../../../components/primitives/Badge';

export const AdminHomePage = () => {
  const { token, currentUser } = useSession();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.getStats(token)
      .then((data) => { if (!cancelled) setStats(data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Админка</span>
          <h1>Обзор платформы</h1>
          <p>Сводная статистика, заявки и список артистов. Здесь — всё, что не видит обычный артист.</p>
        </div>
        <div className="row gap-2">
          <Link to={PATHS.admin.applications} className="btn btn--primary">Заявки</Link>
          <Link to={PATHS.admin.users} className="btn btn--secondary">Пользователи</Link>
        </div>
      </div>

      {loading || !stats ? <p className="muted">Загрузка…</p> : (
        <>
          <div className="stat-grid">
            <div className="stat">
              <div className="stat__label">Всего правил</div>
              <div className="stat__value stat__value--brand">{stats.stats.total}</div>
            </div>
            <div className="stat">
              <div className="stat__label">С точным trackId</div>
              <div className="stat__value">{stats.stats.exact}</div>
            </div>
            <div className="stat">
              <div className="stat__label">Артистов</div>
              <div className="stat__value">{stats.stats.artistsCount}</div>
            </div>
            <div className="stat">
              <div className="stat__label">Слушателей</div>
              <div className="stat__value">{stats.stats.usersCount}</div>
            </div>
            <div className="stat">
              <div className="stat__label">Заявок в очереди</div>
              <div className="stat__value stat__value--brand">{stats.stats.pendingApplications}</div>
            </div>
          </div>

          <section className="card">
            <div className="card__head">
              <div>
                <span className="eyebrow">Топ артистов</span>
                <h2 className="card__title">Кто больше всех подменяет</h2>
              </div>
            </div>
            {stats.topArtists.length === 0 ? (
              <div className="empty-state">
                <h3>Пока нет артистов</h3>
                <p>Как только кто-то одобрит первую заявку, здесь появится рейтинг.</p>
              </div>
            ) : (
              <ul className="stack gap-2">
                {stats.topArtists.map((artist) => (
                  <li key={artist.id} className="row items-center justify-between" style={{ borderTop: '1px solid var(--border)', padding: '0.8rem 0' }}>
                    <div>
                      <strong>{artist.artistName || artist.displayName}</strong>
                      <p className="muted" style={{ fontSize: '0.82rem' }}>{artist.email}</p>
                    </div>
                    <div className="row gap-2">
                      <Badge>{artist.tracksCount} правил</Badge>
                      <Badge variant="success">{artist.exactCount} exact</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
};
