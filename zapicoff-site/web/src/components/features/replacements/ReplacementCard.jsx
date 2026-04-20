import React from 'react';

import { Badge } from '../../primitives/Badge';
import { Button } from '../../primitives/Button';
import { formatBytes, formatDateTime, initials } from '../../../lib/format';

export const ReplacementCard = ({ item, onDelete, canDelete, token }) => {
  // Bearer-aware audio preview: we can't pass Authorization via <audio src>,
  // so preview in the cabinet uses the previewAudioUrl with the token in
  // a query string for convenience. The mod client never sees this URL.
  const audioHref = token
    ? `${item.previewAudioUrl}${item.previewAudioUrl.includes('?') ? '&' : '?'}_t=${encodeURIComponent(token)}`
    : item.previewAudioUrl;

  return (
    <article className="rule-card">
      <div className="rule-card__cover">
        {item.previewCoverUrl ? (
          <img src={item.previewCoverUrl} alt={item.title} />
        ) : (
          <div className="rule-card__placeholder">{initials(item.title)}</div>
        )}
      </div>
      <div className="rule-card__body">
        <div className="rule-card__head">
          <div>
            <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
              <Badge variant={item.matchMode === 'trackId' ? 'success' : 'warning'}>
                {item.matchLabel}
              </Badge>
              {item.trackId ? <Badge>#{item.trackId}</Badge> : null}
              {item.audioCodec ? <Badge>{item.audioCodec.toUpperCase()}</Badge> : null}
            </div>
            <h3>{item.title}</h3>
            <p className="muted">{item.artistName}</p>
          </div>
          <span className="rule-card__meta">{formatDateTime(item.updatedAt)}</span>
        </div>
        {item.description ? <p className="rule-card__description">{item.description}</p> : null}
        <div className="rule-card__footer">
          <div className="stack">
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              {item.albumTitle || 'Сингл'}
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--faint)' }}>
              {formatBytes(item.audioSize)}
            </span>
          </div>
          {canDelete ? (
            <Button variant="danger" size="sm" onClick={() => onDelete(item.id)}>
              Удалить
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
};
