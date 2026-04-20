import React, { useCallback, useEffect, useState } from 'react';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { formatDateTime } from '../../../lib/format';
import { Badge } from '../../../components/primitives/Badge';
import { Button } from '../../../components/primitives/Button';
import { Field } from '../../../components/primitives/Field';

const TABS = [
  { key: 'pending', label: 'Ожидают' },
  { key: 'approved', label: 'Одобрены' },
  { key: 'rejected', label: 'Отклонены' }
];

const statusBadge = (status) => {
  if (status === 'pending') return <Badge variant="warning">Ожидает</Badge>;
  if (status === 'approved') return <Badge variant="success">Одобрено</Badge>;
  if (status === 'rejected') return <Badge variant="danger">Отклонено</Badge>;
  return null;
};

export const AdminApplicationsPage = () => {
  const { token } = useSession();
  const toast = useToast();
  const [tab, setTab] = useState('pending');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(null);
  const [slugOverride, setSlugOverride] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listApplications(token, tab);
      setItems(data.items || []);
    } catch (error) {
      toast.error(error.message || 'Не удалось загрузить заявки');
    } finally {
      setLoading(false);
    }
  }, [token, toast, tab]);

  useEffect(() => { load(); }, [load]);

  const approve = async (app) => {
    setPending(app.id);
    try {
      await api.approveApplication(token, app.id, {
        ownerSlug: slugOverride.trim() || app.ownerSlugPreview,
        note: note.trim()
      });
      toast.success('Заявка одобрена, пользователь стал артистом');
      setSlugOverride('');
      setNote('');
      await load();
    } catch (error) {
      toast.error(error.message || 'Не удалось одобрить');
    } finally {
      setPending(null);
    }
  };

  const reject = async (app) => {
    setPending(app.id);
    try {
      await api.rejectApplication(token, app.id, { note: note.trim() });
      toast.success('Заявка отклонена');
      setNote('');
      await load();
    } catch (error) {
      toast.error(error.message || 'Не удалось отклонить');
    } finally {
      setPending(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Заявки</span>
          <h1>Модерация</h1>
          <p>Рассмотрение анкет на апгрейд до артиста. При одобрении можно поправить slug до финального сохранения.</p>
        </div>
        <div className="row gap-1">
          {TABS.map((item) => (
            <Button
              key={item.key}
              variant={tab === item.key ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setTab(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? <p className="muted">Загрузка…</p> : items.length === 0 ? (
        <div className="empty-state">
          <h3>В этом срезе пока пусто</h3>
          <p>Как только появится новая заявка — она попадёт в очередь.</p>
        </div>
      ) : (
        <div className="stack gap-3">
          {items.map((app) => (
            <article key={app.id} className="card">
              <div className="card__head">
                <div>
                  <div className="row gap-1">
                    {statusBadge(app.status)}
                    {app.assignedOwnerSlug ? <Badge>@{app.assignedOwnerSlug}</Badge> : null}
                  </div>
                  <h3 className="card__title">{app.artistName}</h3>
                  <p className="muted" style={{ fontSize: '0.86rem' }}>
                    {app.displayName || '—'} · {app.email || '—'}
                  </p>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--faint)' }}>
                  {formatDateTime(app.createdAt)}
                </span>
              </div>
              {app.bio ? <p className="muted">{app.bio}</p> : null}
              {app.portfolioUrl ? (
                <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--brand)' }}>
                  <a href={app.portfolioUrl} target="_blank" rel="noreferrer">{app.portfolioUrl}</a>
                </p>
              ) : null}
              {app.decisionNote ? (
                <p className="muted" style={{ marginTop: '0.8rem', fontStyle: 'italic' }}>
                  Заметка админа: {app.decisionNote}
                </p>
              ) : null}

              {app.status === 'pending' ? (
                <div className="stack gap-3" style={{ marginTop: '1.4rem', paddingTop: '1.2rem', borderTop: '1px solid var(--border)' }}>
                  <Field label="Slug" hint={`Превью: ${app.ownerSlugPreview}`}>
                    <input
                      type="text"
                      value={slugOverride}
                      placeholder={app.ownerSlugPreview}
                      onChange={(event) => setSlugOverride(event.target.value)}
                    />
                  </Field>
                  <Field label="Заметка админа (опц.)">
                    <input
                      type="text"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </Field>
                  <div className="row gap-2">
                    <Button
                      variant="primary"
                      onClick={() => approve(app)}
                      disabled={pending === app.id}
                    >
                      Одобрить
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => reject(app)}
                      disabled={pending === app.id}
                    >
                      Отклонить
                    </Button>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </>
  );
};
