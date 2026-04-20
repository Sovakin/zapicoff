import React from 'react';

import { Button } from '../../primitives/Button';
import { Notice } from '../../primitives/Notice';
import { StatusDot } from '../../primitives/StatusDot';

export const TrackLookupPanel = ({ lookup, onSearch, onPick, disabled }) => (
  <section className="lookup">
    <div className="lookup__head">
      <div>
        <span className="eyebrow">Поиск в Яндекс Музыке</span>
        <h3 className="card__title">Точная привязка к треку</h3>
      </div>
      <Button variant="secondary" size="sm" disabled={disabled || lookup.loading} onClick={onSearch}>
        {lookup.loading ? 'Ищу…' : 'Найти трек'}
      </Button>
    </div>

    {lookup.error ? <Notice type="error" title="Поиск не сработал">{lookup.error}</Notice> : null}

    {lookup.exactMatch ? (
      <div className="row items-center gap-2" style={{ padding: '0.6rem 0' }}>
        <StatusDot live />
        <div>
          <strong>Точный трек найден автоматически</strong>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            {lookup.exactMatch.title} · {lookup.exactMatch.artistName}
          </p>
        </div>
      </div>
    ) : null}

    {lookup.queried && lookup.items.length === 0 && !lookup.loading ? (
      <div className="empty-state">
        <h3>Совпадений нет</h3>
        <p>Можно сохранить трек и мод попробует закрепить его позже автоматически.</p>
      </div>
    ) : null}

    <div className="lookup__candidates">
      {lookup.items.map((item) => (
        <button
          key={item.trackId}
          type="button"
          className={lookup.selectedTrackId === item.trackId ? 'lookup__candidate is-selected' : 'lookup__candidate'}
          onClick={() => onPick(item)}
        >
          <div>
            <strong>{item.title}</strong>
            <p>{item.artistName}</p>
            <p className="mono" style={{ fontSize: '0.72rem' }}>{item.albumTitle || 'Без альбома'}</p>
          </div>
          <div className="stack text-right gap-1">
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
              {item.isExactMatch ? 'Точный матч' : 'Вариант'}
            </span>
            <code>#{item.trackId}</code>
          </div>
        </button>
      ))}
    </div>
  </section>
);
