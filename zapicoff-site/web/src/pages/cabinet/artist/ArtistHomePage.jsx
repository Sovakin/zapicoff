import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { formatDateTime } from '../../../lib/format';
import { PATHS } from '../../../routes';
import { Badge } from '../../../components/primitives/Badge';

export const ArtistHomePage = () => {
  const { currentUser, token } = useSession();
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
          <span className="eyebrow">Кабинет артиста</span>
          <h1>{currentUser.artistName || currentUser.displayName}</h1>
          <p>
            Это твой личный пульт. Загружай треки, закрепляй trackId и управляй правилами подмены для всех слушателей мода.
          </p>
        </div>
        <Link to={PATHS.artist.upload} className="btn btn--primary">Загрузить новый трек</Link>
      </div>

      {loading ? <p className="muted">Загрузка…</p> : stats ? (
        <>
          <div className="stat-grid">
            <div className="stat">
              <div className="stat__label">Моих правил</div>
              <div className="stat__value stat__value--brand">{stats.stats.total}</div>
            </div>
            <div className="stat">
              <div className="stat__label">С точным trackId</div>
              <div className="stat__value">{stats.stats.exact}</div>
            </div>
            <div className="stat">
              <div className="stat__label">По метаданным</div>
              <div className="stat__value">{stats.stats.pending}</div>
            </div>
            <div className="stat">
              <div className="stat__label">Точность матча</div>
              <div className="stat__value">{stats.stats.exactRatio}%</div>
            </div>
          </div>

          <section className="card">
            <div className="card__head">
              <div>
                <span className="eyebrow">Последние правила</span>
                <h2 className="card__title">Что играет у слушателей</h2>
              </div>
              <Link to={PATHS.artist.rules} className="btn btn--ghost btn--sm">Все правила →</Link>
            </div>
            {stats.recentTracks.length === 0 ? (
              <div className="empty-state">
                <h3>Пока пусто</h3>
                <p>Загрузите первый трек — дальше сразу увидите его здесь.</p>
              </div>
            ) : (
              <ul className="stack gap-2">
                {stats.recentTracks.map((item) => (
                  <li key={item.id} className="row items-center justify-between gap-3" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.8rem', paddingBottom: '0.8rem' }}>
                    <div className="stack">
                      <strong>{item.title}</strong>
                      <span className="muted" style={{ fontSize: '0.84rem' }}>
                        {item.albumTitle || 'Сингл'} · обновлено {formatDateTime(item.updatedAt)}
                      </span>
                    </div>
                    <Badge variant={item.matchMode === 'trackId' ? 'success' : 'warning'}>
                      {item.matchLabel}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </>
  );
};
